# ClipMind — Debug Skill

You are diagnosing and fixing **bugs** in ClipMind across all layers: Tauri IPC, Rust backend, React frontend, SQLite, and AI integration.

## Diagnostic workflow

1. **Reproduce** — Identify the exact steps to trigger the bug
2. **Isolate** — Determine which layer is responsible (frontend, IPC, backend, DB, AI)
3. **Root cause** — Read error logs, check types, trace data flow
4. **Fix** — Apply minimal targeted fix in the correct module
5. **Verify** — Run relevant tests, confirm the fix doesn't regress

## Common issue categories

### Tauri IPC errors

| Symptom | Likely cause | Fix |
|---|---|---|
| `invoke() returns undefined` | Command not registered in `lib.rs` `generate_handler![]` | Add command to the macro |
| `Unresolved function` | Mismatched command name between Rust and TypeScript | Verify names in `lib.rs` and `lib/ipc.ts` match exactly |
| `Failed to deserialize` | Rust struct fields don't match JSON from frontend | Check `serde(rename)` attributes; compare `models.rs` with `ipc.ts` types |
| `Window not found` | Using wrong window label in `window.emit()` | Use `"main"` label or get window from `app.get_webview_window()` |

### Clipboard watcher issues

| Symptom | Likely cause | Fix |
|---|---|---|
| Clips not appearing | Watcher thread panicked silently | Add `catch_unwind` in watcher loop; check arboard errors |
| Duplicate clips | SHA256 hash not trimming whitespace | Ensure `SHA256(content.trim())` before comparison |
| High CPU in idle | Poll interval too low | Verify 400ms `thread::sleep` in watcher loop |
| Image clips crash | arboard returning unsupported format | Guard `get_image()` with `match` instead of `unwrap` |

### Database errors

| Symptom | Likely cause | Fix |
|---|---|---|
| `database is locked` | Missing WAL mode pragma | Run `PRAGMA journal_mode=WAL` on connection open |
| `UNIQUE constraint failed` | Expected for dedup — not a bug | Use `INSERT OR IGNORE`; check it's not `INSERT OR ABORT` |
| FTS5 out of sync | Trigger missing or incorrect | Verify all 3 triggers (ai, ad, au) exist in migration |
| `no such table: clips_fts` | Migration didn't run | Check `run_migrations()` called before first query |

### AI service errors

| Symptom | Likely cause | Fix |
|---|---|---|
| No AI response | API key not in keychain | Check `has_api_key` returns true; guide user to Settings |
| `401 Unauthorized` | Invalid API key | Validate key format `sk-ant-*` before storing |
| `429 Too Many Requests` | Rate limit exceeded | Verify exponential backoff (1s/2s/4s) and Semaphore(3) |
| Streaming stops mid-response | SSE parser dropped incomplete chunk | Buffer partial chunks; only emit on complete `data:` lines |
| `done: true` never emitted | Error path doesn't emit final chunk | Ensure `done: true` is emitted in both success and error paths |

### React / UI issues

| Symptom | Likely cause | Fix |
|---|---|---|
| List not scrolling smoothly | Missing virtual list | Use `@tanstack/react-virtual`; never render all clips |
| Search results stale | Debounce not clearing previous results | Reset clips before new search; verify 100ms debounce |
| Event listener leak | Missing cleanup in useEffect | Return `unlisten.then(f => f())` in useEffect cleanup |
| i18n key showing as raw key | Missing translation key in locale JSON | Add key to both `en.json` and `vi.json` |
| Dark mode not applying | `dark` class not on root element | Check class-based dark mode in `tailwind.config.ts` |

## Debug tools

### Rust backend
```bash
# Run with verbose logging
RUST_LOG=debug npm run tauri dev

# Test specific module
cargo test --manifest-path src-tauri/Cargo.toml storage::tests

# Check for clippy warnings
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
```

### Frontend
```bash
# Check TypeScript errors
npx tsc --noEmit

# Run specific test file
npx vitest run tests/unit/store.test.ts

# Check for lint issues
npm run lint
```

### Database
```bash
# Inspect database directly (find path in app data dir)
sqlite3 ~/.local/share/io.clipmind.app/clipmind.db ".tables"
sqlite3 ~/.local/share/io.clipmind.app/clipmind.db "PRAGMA journal_mode;"
sqlite3 ~/.local/share/io.clipmind.app/clipmind.db "SELECT count(*) FROM clips;"
```

## Instructions

When asked to debug an issue in ClipMind:
1. Ask for or identify the error message and reproduction steps
2. Determine which layer (frontend/IPC/backend/DB/AI) is responsible
3. Read the relevant source files before proposing a fix
4. Apply the minimal fix in the correct module; avoid shotgun debugging
5. Run `cargo test` and `npm test -- --run` to verify no regressions
6. If the bug relates to IPC, verify both Rust and TypeScript sides are in sync
7. For DB issues, check migration state and pragma configuration
8. For AI issues, always ensure `done: true` is emitted on all code paths
