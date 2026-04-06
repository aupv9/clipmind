# ClipMind — Tauri IPC Skill

You are implementing or reviewing the **Tauri IPC bridge** for ClipMind — type-safe communication between Rust backend and React frontend via tauri-specta.

## Architecture
```
React (Renderer process)
  └── lib/ipc.ts  →  invoke('command_name', args)
                         │  (IPC bridge — contextBridge)
Rust (Main process)
  └── commands/   →  #[tauri::command] fn
```

Security: Renderer has **no direct access** to filesystem, network, or OS. All sensitive operations go through Rust commands with explicit validation.

## Tauri command definitions (Rust)

### src-tauri/src/commands/clips.rs
```rust
use tauri::State;
use crate::services::storage::StorageService;
use crate::error::AppError;

#[tauri::command]
pub async fn get_clips(
    limit: i64,
    offset: i64,
    storage: State<'_, StorageService>,
) -> Result<Vec<Clip>, String> {
    storage.get_clips(limit, offset).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn search_clips(
    query: String,
    storage: State<'_, StorageService>,
) -> Result<Vec<Clip>, String> {
    storage.search_clips(&query).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn pin_clip(
    id: String,
    pinned: bool,
    storage: State<'_, StorageService>,
) -> Result<(), String> {
    storage.pin_clip(&id, pinned).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_clip(
    id: String,
    storage: State<'_, StorageService>,
) -> Result<(), String> {
    storage.delete_clip(&id).map_err(|e| e.to_string())
}
```

### src-tauri/src/commands/ai.rs
```rust
#[tauri::command]
pub async fn transform_clip(
    clip_id: String,
    action: AIAction,           // Serialize/Deserialize via serde
    window: tauri::Window,
    storage: State<'_, StorageService>,
    ai: State<'_, AIService>,
) -> Result<(), String> {
    ai.transform(&clip_id, action, &window, &storage)
        .await
        .map_err(|e| e.to_string())
}
```

### src-tauri/src/commands/settings.rs
```rust
#[tauri::command]
pub async fn get_setting(key: String, storage: State<'_, StorageService>) -> Result<Option<String>, String> {
    storage.get_setting(&key).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn set_setting(key: String, value: String, storage: State<'_, StorageService>) -> Result<(), String> {
    storage.set_setting(&key, &value).map_err(|e| e.to_string())
}

// API key via OS keychain — NOT the settings table
#[tauri::command]
pub async fn set_api_key(key: String) -> Result<(), String> {
    keychain::set("clipmind", "anthropic_api_key", &key).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn has_api_key() -> Result<bool, String> {
    Ok(keychain::get("clipmind", "anthropic_api_key").is_ok())
}
```

### lib.rs — register all commands
```rust
pub fn run() {
    tauri::Builder::default()
        .manage(StorageService::new().expect("DB init failed"))
        .manage(AIService::new())
        .invoke_handler(tauri::generate_handler![
            commands::clips::get_clips,
            commands::clips::search_clips,
            commands::clips::pin_clip,
            commands::clips::delete_clip,
            commands::ai::transform_clip,
            commands::settings::get_setting,
            commands::settings::set_setting,
            commands::settings::set_api_key,
            commands::settings::has_api_key,
        ])
        .run(tauri::generate_context!())
        .expect("error running tauri app");
}
```

## Frontend IPC wrapper (src/lib/ipc.ts)
```typescript
import { invoke } from '@tauri-apps/api/tauri';

export type ClipType = 'text' | 'url' | 'email' | 'code' | 'image_path';
export type AIAction =
  | 'TranslateViEn'
  | 'TranslateEnVi'
  | 'Summarize'
  | 'RewriteFormal'
  | 'FixGrammar'
  | { Custom: string };

export interface Clip {
  id: string;
  content: string;
  type: ClipType;
  pinned: boolean;
  tags: string[];
  ai_summary: string | null;
  created_at: number;
  used_at: number | null;
}

export interface AIChunk {
  clip_id: string;
  delta: string;
  done: boolean;
}

export const ipc = {
  getClips:      (limit: number, offset: number) => invoke<Clip[]>('get_clips', { limit, offset }),
  searchClips:   (query: string)                 => invoke<Clip[]>('search_clips', { query }),
  pinClip:       (id: string, pinned: boolean)   => invoke<void>('pin_clip', { id, pinned }),
  deleteClip:    (id: string)                    => invoke<void>('delete_clip', { id }),
  transformClip: (clipId: string, action: AIAction) => invoke<void>('transform_clip', { clipId, action }),
  getSetting:    (key: string)                   => invoke<string | null>('get_setting', { key }),
  setSetting:    (key: string, value: string)    => invoke<void>('set_setting', { key, value }),
  setApiKey:     (key: string)                   => invoke<void>('set_api_key', { key }),
  hasApiKey:     ()                              => invoke<boolean>('has_api_key'),
};
```

## Tauri events (Rust → React)

| Event name | Payload type | When emitted |
|---|---|---|
| `clip-new` | `Clip` | New clipboard content detected |
| `ai-chunk` | `AIChunk { clip_id, delta, done }` | Each streaming token from AI |

### Listen pattern (React)
```ts
import { listen } from '@tauri-apps/api/event';

// Always clean up listeners in useEffect return
useEffect(() => {
  const unlisten = listen<Clip>('clip-new', ({ payload }) => {
    clipsStore.prependClip(payload);
  });
  return () => { unlisten.then(f => f()); };
}, []);
```

## tauri.conf.json security
```json
{
  "tauri": {
    "allowlist": {
      "all": false,
      "clipboard": { "all": false },
      "globalShortcut": { "all": true },
      "systemTray": {},
      "event": { "all": true },
      "window": { "all": true }
    },
    "security": {
      "csp": "default-src 'self'"
    }
  }
}
```

## Instructions
When implementing or reviewing IPC code for ClipMind:
1. All commands must return `Result<T, String>` — errors are serialized as strings over IPC
2. Use Tauri `State<>` for dependency injection — never use globals or `Mutex<Option<T>>`
3. Every command defined in Rust must have a matching typed wrapper in `lib/ipc.ts`
4. Never call `invoke()` directly in React components — always go through `ipc.*`
5. Tauri events (Rust→React) must have TypeScript interfaces matching Rust structs exactly
6. Event listeners must be cleaned up in `useEffect` return function
7. The API key must use keychain commands — never pass it through regular `settings` commands
8. Validate all user-supplied inputs in Rust before passing to services (empty strings, length limits)
