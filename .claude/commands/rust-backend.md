# ClipMind — Rust Backend Skill

You are implementing the **Rust backend** for ClipMind, a Tauri 2 desktop clipboard manager with AI.

## Stack
- **Tauri 2.0** (main process, IPC bridge)
- **Rust stable** — idiomatic, no unsafe unless justified
- **arboard** — cross-platform clipboard access (text + image)
- **rusqlite + r2d2_sqlite** — SQLite connection pool
- **reqwest + tokio** — async HTTP, SSE streaming
- **tauri-specta** — type-safe IPC command generation

## Project layout (Rust side)
```
src-tauri/src/
├── main.rs          ← setup tray, hotkey, window, watcher start
├── lib.rs           ← register all tauri::commands
├── error.rs         ← AppError enum, impl Into<String> for IPC
├── commands/
│   ├── clips.rs     ← get_clips, search_clips, pin_clip, delete_clip
│   ├── ai.rs        ← transform_clip (streaming via window.emit)
│   └── settings.rs  ← get_setting, set_setting, api_key via keychain
└── services/
    ├── clipboard.rs ← arboard watcher loop (400 ms poll)
    ├── storage.rs   ← rusqlite pool, migrations, FTS5
    └── ai.rs        ← reqwest Anthropic client, SSE parser
```

## Key patterns

### ClipboardWatcher
- Runs in `std::thread::spawn` — never block the Tauri main thread
- Poll arboard every **400 ms**
- Deduplicate with `SHA256(trim(content))` — skip if hash unchanged
- Detect clip type: `url` (regex), `email` (regex), `code` (heuristic), `text`
- Emit `"clip-new"` Tauri event to renderer on new clip

### StorageService
- WAL mode: `PRAGMA journal_mode=WAL` for concurrent reads
- Embed SQL migrations with `include_str!()` — run on startup
- FTS5 virtual table synced via triggers on `clips` INSERT/DELETE
- Connection pool via `r2d2_sqlite`

### AIService
- POST `https://api.anthropic.com/v1/messages` with `stream: true`
- Parse SSE chunks, emit `"ai-chunk"` Tauri event per token
- Concurrency limit: `tokio::sync::Semaphore(3)` — max 3 parallel requests
- Rate-limit 429: exponential backoff 1 s → 2 s → 4 s
- Check `ai_cache` table before calling API — return cached result if hit

### Error handling
- Define `AppError` enum in `error.rs`
- All commands return `Result<T, String>` (String is serializable over IPC)
- No panics in service code — propagate errors upward

## Database schema (reference)
```sql
CREATE TABLE clips (
  id TEXT PRIMARY KEY,        -- UUID v4
  content TEXT NOT NULL,
  type TEXT NOT NULL,         -- text|url|email|code|image_path
  hash TEXT NOT NULL UNIQUE,  -- SHA256(trim(content))
  pinned INTEGER DEFAULT 0,
  tags TEXT DEFAULT '[]',     -- JSON array
  ai_summary TEXT,
  created_at INTEGER NOT NULL, -- Unix ms
  used_at INTEGER
);
CREATE VIRTUAL TABLE clips_fts USING fts5(content, content=clips, content_rowid=rowid);
CREATE TABLE ai_cache (clip_id TEXT, action TEXT, result TEXT, created_at INTEGER, PRIMARY KEY (clip_id, action));
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
```

## Non-functional targets
| Metric | Target |
|---|---|
| Hotkey → popup | < 150 ms |
| AI first token | < 2 s |
| RAM idle | < 80 MB |
| Search query | < 50 ms |

## Instructions
When asked to implement or review Rust backend code for ClipMind:
1. Follow the file layout above — put code in the correct module
2. Use async/await (tokio) for I/O; use `std::thread` only for the clipboard watcher loop
3. All IPC-exposed functions use `#[tauri::command]` and return `Result<T, String>`
4. Never store the Anthropic API key in plaintext — use `tauri-plugin-keychain`
5. Write `cargo test` unit tests for: type detection, SHA256 dedup, prompt building, SQL queries
6. Apply idiomatic Rust: `?` operator, `impl From<X> for AppError`, derive macros
7. Flag any unsafe code and explain why it is necessary
