# ClipMind — AI Service Skill

You are implementing the **AI integration** for ClipMind — inline text transformation powered by Anthropic Claude, streamed token-by-token to the UI.

## Model & API
- **Model**: `claude-haiku-4-5-20251001` (fast + cheap for inline transform)
- **Endpoint**: `POST https://api.anthropic.com/v1/messages`
- **Streaming**: `"stream": true` → parse SSE, emit per-token Tauri events
- **BYOK**: user's own Anthropic API key stored in OS keychain via `tauri-plugin-keychain`

## AI Actions

| Action | Prompt template | Notes |
|---|---|---|
| Translate VI→EN | `Translate to English. Return only translated text.\n\n{content}` | haiku |
| Translate EN→VI | `Dịch sang tiếng Việt. Chỉ trả về bản dịch.\n\n{content}` | haiku |
| Summarize | `Summarize in 1-2 sentences. Return only summary.\n\n{content}` | haiku |
| Rewrite formal | `Rewrite in formal professional tone. Return only rewritten text.\n\n{content}` | haiku |
| Fix grammar | `Fix grammar and spelling. Return only corrected text.\n\n{content}` | haiku |
| Custom | `{user_prompt}\n\n{content}` | user-defined prompt |

## Rust implementation (src-tauri/src/services/ai.rs)

### Request structure
```rust
#[derive(Serialize)]
struct AnthropicRequest<'a> {
    model: &'a str,
    max_tokens: u32,
    stream: bool,
    messages: Vec<Message<'a>>,
}
```

### Streaming command
```rust
#[tauri::command]
pub async fn transform_clip(
    clip_id: String,
    action: AIAction,
    window: tauri::Window,
) -> Result<(), String> {
    let text = storage::get_clip_content(&clip_id)?;
    // Check cache first
    if let Ok(cached) = storage::get_ai_cache(&clip_id, &action.name()) {
        window.emit("ai-chunk", AIChunk { clip_id, delta: cached, done: true }).ok();
        return Ok(());
    }
    let prompt = action.build_prompt(&text);
    let mut stream = anthropic_client::stream_message(prompt).await?;
    let mut full_result = String::new();
    while let Some(chunk) = stream.next().await {
        let delta = chunk?;
        full_result.push_str(&delta);
        window.emit("ai-chunk", AIChunk {
            clip_id: clip_id.clone(),
            delta,
            done: false,
        }).ok();
    }
    // Cache the full result
    storage::set_ai_cache(&clip_id, &action.name(), &full_result).ok();
    window.emit("ai-chunk", AIChunk { clip_id, delta: String::new(), done: true }).ok();
    Ok(())
}
```

### Concurrency & rate limiting
```rust
// Max 3 concurrent AI requests
static AI_SEMAPHORE: Lazy<Semaphore> = Lazy::new(|| Semaphore::new(3));

// 429 exponential backoff
async fn with_backoff<F, T>(mut f: F) -> Result<T, AppError>
where F: FnMut() -> BoxFuture<'static, Result<T, AppError>> {
    let delays = [1, 2, 4]; // seconds
    for delay in delays {
        match f().await {
            Err(AppError::RateLimit) => tokio::time::sleep(Duration::from_secs(delay)).await,
            result => return result,
        }
    }
    f().await
}
```

## React implementation

### AIResultPane component
```tsx
function AIResultPane({ clipId }: { clipId: string }) {
  const [result, setResult] = useState('');
  const [streaming, setStreaming] = useState(false);

  useEffect(() => {
    const unlisten = listen<AIChunk>('ai-chunk', ({ payload }) => {
      if (payload.clip_id !== clipId) return;
      if (payload.done) { setStreaming(false); return; }
      setResult(prev => prev + payload.delta);
    });
    return () => { unlisten.then(f => f()); };
  }, [clipId]);

  return <div className="ai-result">{streaming && <Spinner />}{result}</div>;
}
```

### Triggering an AI action
```ts
async function runAIAction(clipId: string, action: AIAction) {
  setStreaming(true);
  setResult('');
  await ipc.transformClip(clipId, action); // fire-and-forget, result comes via event
}
```

## Caching strategy
- `ai_cache` table: `(clip_id, action)` PRIMARY KEY
- Always check cache before calling API — return immediately if hit
- Cache persists indefinitely (clips deleted → cascade delete cache)
- No TTL — AI results for same content+action are deterministic enough

## Error states (UI must handle)
| State | UX |
|---|---|
| No API key | AI tab disabled, tooltip "Add API key in Settings" |
| 429 rate limit | Show "Rate limited — retrying…" spinner |
| Network offline | Show "No internet connection" — app continues normally |
| API error 4xx | Show error message from response body |
| Timeout (> 10s) | Cancel stream, show "Request timed out" |

## Instructions
When asked to implement or review AI service code for ClipMind:
1. Always check `ai_cache` before calling the Anthropic API
2. Use `claude-haiku-4-5-20251001` — do NOT use Sonnet/Opus for inline transforms (cost)
3. Streaming is mandatory — never await the full response before sending to UI
4. API key must be read from OS keychain at request time — never store in memory long-term
5. Implement the semaphore concurrency limit (3) and 429 backoff
6. All 6 action types must have matching prompt templates
7. Emit `done: true` chunk always — even on error (so UI can reset loading state)
8. Write unit tests for: prompt building per action, cache hit/miss logic, 429 backoff
