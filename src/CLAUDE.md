# ClipMind — React Frontend

## Module layout

```
src/
  main.tsx                 React entry (StrictMode, i18n init)
  App.tsx                  Root component: nav tabs (history/settings) + clip-new listener
  store/
    clips.ts               Zustand: clip list, query, prepend/update/remove
    settings.ts            Zustand: API key status, hotkey, language, theme
    ui.ts                  Zustand: active view, active clip, streaming state
  components/
    HistoryPanel/
      index.tsx            Virtual list with debounced search (100ms)
      ClipCard.tsx          Type badge, relative time, pin star, copy button
    QuickLauncher/
      index.tsx            Frameless popup window (hotkey-triggered)
      SearchBar.tsx         Search input
    ActionMenu/
      index.tsx            Right-click context menu with AI actions
      AIResultPane.tsx     Streaming token display
    Settings/
      index.tsx            Settings page layout
      APIKeyInput.tsx      Masked input, save to OS keychain via IPC
      HotkeyConfig.tsx     Hotkey configuration
  lib/
    ipc.ts                 Typed invoke() wrappers -- ALL IPC goes through here
    utils.ts               Time format, truncate, type detect, SHA256
    i18n.ts                i18next setup with EN/VI namespaces
  locales/
    en.json                English translations
    vi.json                Vietnamese translations
```

## Conventions

- TypeScript strict mode: no `any`, no unused locals/params
- All IPC calls through `lib/ipc.ts`; never call `invoke()` directly in components
- State via Zustand stores; no prop drilling between components
- All user-visible strings via `useTranslation()` (i18next); no hardcoded text
- Virtual list required for clip lists (`@tanstack/react-virtual`, 64px row height, overscan 5)
- Tauri event listeners must be cleaned up in `useEffect` return
- Components < 150 lines; extract sub-components when larger
- Query by role/label in tests, not by CSS class

## IPC types

Types in `lib/ipc.ts` must exactly match Rust structs in `src-tauri/src/models.rs`:
- `Clip`: matches `Clip` struct (note: Rust `clip_type` field, serde rename)
- `AIAction`: tagged union matching `AIAction` enum (`{ type: "...", value?: string }`)
- `AIChunk`: matches `AIChunk` struct

## Tauri events (listened in React)

| Event | Payload | Used in |
|---|---|---|
| `clip-new` | `Clip` | `App.tsx` -- prepend to clips store |
| `ai-chunk` | `AIChunk` | `AIResultPane.tsx` -- append streaming tokens |

## Testing

```bash
npm test              # watch mode
npm test -- --run     # single run (CI)
npx tsc --noEmit      # type check
npm run lint          # ESLint
```

Mock `@tauri-apps/api/core` and `@tauri-apps/api/event` in all Vitest tests (see `tests/unit/setup.ts`).
