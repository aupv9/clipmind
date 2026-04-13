# ClipMind

Smart clipboard manager with inline AI transforms. Built with Tauri 2 + React 18 + Rust.

## Architecture

```
src/                  React 18 + TypeScript frontend (Vite, Zustand, Tailwind CSS)
src-tauri/src/        Rust backend (Tauri 2, SQLite+FTS5, Anthropic Claude API)
tests/                Frontend unit tests (Vitest) and E2E tests (Playwright)
.claude/commands/     Claude Code skills for each project domain
.github/workflows/    CI (3-platform matrix) and Release pipelines
```

### Data flow

```
Clipboard (OS) --> ClipboardWatcher (Rust, 400ms poll)
  --> SHA256 dedup --> SQLite INSERT OR IGNORE
  --> Tauri event "clip-new" --> React Zustand store --> Virtual list UI

User action --> React ipc.* wrapper --> Tauri #[tauri::command]
  --> StorageService / AIService --> Result<T, String> back to React

AI action --> Check ai_cache --> Anthropic API (streaming SSE)
  --> Tauri event "ai-chunk" per token --> React AIResultPane
```

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Tauri 2.0 (no Electron) |
| Frontend | React 18, TypeScript 5 (strict), Vite 5 |
| Styling | Tailwind CSS 3, class-based dark mode |
| State | Zustand 4 (clips, settings, ui stores) |
| Virtual list | @tanstack/react-virtual 3 |
| i18n | i18next + react-i18next (EN/VI) |
| Backend | Rust stable, edition 2021 |
| Database | SQLite (WAL mode) + FTS5 full-text search |
| AI | Anthropic Claude API (claude-haiku-4-5-20251001, streaming SSE) |
| IPC | Tauri commands (Result<T, String>) + Tauri events |
| Clipboard | arboard 3 (cross-platform text+image) |
| Keychain | keyring 2 (OS keychain for API key) |
| CI | GitHub Actions (ubuntu, macos, windows matrix) |

## Development commands

```bash
# Frontend dev server (port 1420)
npm run dev

# Full Tauri app (frontend + Rust backend)
npm run tauri dev

# Run frontend tests
npm test              # watch mode
npm test -- --run     # single run (CI)

# Run Rust tests
cargo test --manifest-path src-tauri/Cargo.toml

# Lint & type check
npm run lint                                                    # ESLint
npx tsc --noEmit                                                # TypeScript
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check       # rustfmt
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings # clippy

# Build production
npm run tauri build
```

## Code conventions

### Rust (src-tauri/)

- All IPC commands return `Result<T, String>` -- errors serialize as strings
- Use `AppError` enum in `error.rs` with `From` impls; convert via `.map_err(|e| e.to_string())`
- Use `State<'_, StorageService>` for dependency injection; no global state
- Clipboard watcher runs in `std::thread::spawn`; AI/network uses tokio async
- SQL: always parameterized queries (`?1`, `?2`); never string interpolation
- Schema changes go through migration files in `src-tauri/migrations/`
- No `unsafe` unless justified with a comment explaining why
- API key stored in OS keychain via `keyring` crate; never in plaintext

### TypeScript (src/)

- Strict mode: no `any`, explicit return types on exported functions
- All IPC calls go through `src/lib/ipc.ts` wrappers; never call `invoke()` directly
- State management via Zustand stores (`store/clips.ts`, `store/settings.ts`, `store/ui.ts`); no prop drilling
- All user-facing strings use `useTranslation()` from react-i18next; no hardcoded text
- Virtual list mandatory for rendering clips (10k+ items)
- Event listeners cleaned up in `useEffect` return function
- Components under 150 lines; split into sub-components when larger

### Database

- SQLite with WAL mode, FTS5 for full-text search
- FTS5 sync via triggers (not application code)
- Dedup: `UNIQUE(hash)` constraint + `INSERT OR IGNORE`
- `ai_cache` uses `ON DELETE CASCADE` from clips

### Git & CI

- Conventional commits: `feat:`, `fix:`, `docs:`, `perf:`, `refactor:`, `test:`, `chore:`
- CI runs on all 3 platforms (ubuntu, macos, windows) for every push/PR
- Version sync required: `package.json`, `Cargo.toml`, `tauri.conf.json` must match

## Performance targets

| Metric | Target |
|---|---|
| Hotkey to popup | < 150 ms |
| FTS5 search (10k clips) | < 50 ms |
| Insert clip | < 10 ms |
| AI first token | < 2 s |
| Virtual list scroll (10k) | >= 55 FPS |
| RAM idle | < 80 MB |
| Installer size | < 10 MB |
| Startup | < 1 s |

## Key file locations

| Purpose | Path |
|---|---|
| Tauri app entry | `src-tauri/src/lib.rs` |
| Rust main | `src-tauri/src/main.rs` |
| Error types | `src-tauri/src/error.rs` |
| Data models | `src-tauri/src/models.rs` |
| IPC commands | `src-tauri/src/commands/{clips,ai,settings}.rs` |
| Services | `src-tauri/src/services/{clipboard,storage,ai}.rs` |
| DB migrations | `src-tauri/migrations/001_initial.sql` |
| React entry | `src/main.tsx`, `src/App.tsx` |
| IPC wrappers | `src/lib/ipc.ts` |
| Zustand stores | `src/store/{clips,settings,ui}.ts` |
| Components | `src/components/{HistoryPanel,ActionMenu,Settings,QuickLauncher}/` |
| i18n config | `src/lib/i18n.ts`, `src/locales/{en,vi}.json` |
| Test setup | `tests/unit/setup.ts` |
| CI config | `.github/workflows/ci.yml` |
| Release config | `.github/workflows/release.yml` |
