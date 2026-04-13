# ClipMind — Rust Backend

## Module layout

```
src/
  main.rs            Tauri entry point (calls clipmind_lib::run())
  lib.rs             Plugin registration, state management, command handler registration
  error.rs           AppError enum with From impls for rusqlite, io, reqwest, r2d2
  models.rs          Clip, ClipType, AIAction, AIChunk (all Serialize/Deserialize)
  commands/
    clips.rs         get_clips, search_clips, pin_clip, delete_clip
    ai.rs            transform_clip (streaming via window.emit)
    settings.rs      get_setting, set_setting, set_api_key, has_api_key
  services/
    clipboard.rs     ClipboardWatcher (std::thread, 400ms poll, SHA256 dedup)
    storage.rs       StorageService (rusqlite + r2d2 pool, migrations, FTS5)
    ai.rs            AIService (reqwest, SSE streaming, Semaphore(3), backoff)
migrations/
  001_initial.sql    Full schema: clips, clips_fts, ai_cache, settings + triggers
```

## Conventions

- Every `#[tauri::command]` returns `Result<T, String>`
- Convert errors: `.map_err(|e| e.to_string())`
- Dependency injection via `State<'_, StorageService>` and `State<'_, AIService>`
- Clipboard watcher uses `std::thread::spawn` (not tokio) to avoid blocking Tauri main thread
- All async I/O (AI calls, network) uses tokio
- SQL always parameterized (`?1`, `?2`); never format! into queries
- API key: read from OS keychain at request time via `keyring` crate; never cache in memory
- No `unsafe` blocks unless justified with inline comment

## Error handling

`AppError` variants: `Database`, `Io`, `Network`, `NoApiKey`, `RateLimit`, `Other(String)`

All have `From` impls. Convert to `String` for IPC via `impl From<AppError> for String`.

## Adding a new IPC command

1. Add function in `commands/*.rs` with `#[tauri::command]`
2. Register in `lib.rs` `generate_handler![]` macro
3. Add matching typed wrapper in `src/lib/ipc.ts`

## Adding a database migration

1. Create `migrations/NNN_description.sql`
2. Add to `MIGRATIONS` array in `services/storage.rs`
3. Migration runs automatically on next startup

## Testing

```bash
cargo test --manifest-path src-tauri/Cargo.toml
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
```

Use `StorageService::new_in_memory()` for tests; never use real DB files.
