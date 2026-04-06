# ClipMind — React Frontend Skill

You are implementing the **React/TypeScript frontend** for ClipMind, a Tauri 2 desktop clipboard manager with AI.

## Stack
- **React 18 + TypeScript** (strict mode)
- **Zustand** — lightweight state (no Redux boilerplate)
- **Tailwind CSS + shadcn/ui** — styling and component primitives
- **@tanstack/react-virtual** — virtual list for 10k+ clips
- **i18next** — EN/VI internationalization
- **Vitest** — unit tests; **Playwright** — E2E

## Project layout (frontend)
```
src/
├── main.tsx
├── App.tsx
├── store/
│   ├── clips.ts        ← clip list, search query, selected clip
│   ├── settings.ts     ← api key (masked), hotkey, language, theme
│   └── ui.ts           ← launcher open/close, active clip id, streaming state
├── components/
│   ├── HistoryPanel/
│   │   ├── index.tsx       ← virtual list, debounced search
│   │   └── ClipCard.tsx    ← type badge, relative time, pin star, copy btn
│   ├── QuickLauncher/
│   │   ├── index.tsx       ← frameless popup window (hotkey-triggered)
│   │   └── SearchBar.tsx
│   ├── ActionMenu/
│   │   ├── index.tsx       ← right-click context menu with AI actions
│   │   └── AIResultPane.tsx ← streaming token display
│   └── Settings/
│       ├── index.tsx
│       ├── APIKeyInput.tsx  ← masked input, save to keychain via IPC
│       └── HotkeyConfig.tsx
├── lib/
│   ├── ipc.ts          ← typed invoke() wrappers (tauri-specta generated)
│   ├── utils.ts        ← time format, truncate, type detect, SHA256
│   └── i18n.ts         ← i18next setup with EN/VI namespaces
└── locales/
    ├── en.json
    └── vi.json
```

## Key patterns

### Virtual list
```tsx
// HistoryPanel — render only visible rows from 10k clips
import { useVirtualizer } from '@tanstack/react-virtual';
// rowHeight: 64px, overscan: 5
```
Never render all clips at once — always use virtualizer.

### Search with debounce
```ts
// 100 ms debounce before calling search_clips IPC
const debouncedSearch = useDebouncedCallback(async (q: string) => {
  const results = await ipc.searchClips(q);
  clipsStore.setClips(results);
}, 100);
```

### AI streaming listener
```ts
useEffect(() => {
  const unlisten = listen<AIChunk>('ai-chunk', ({ payload }) => {
    if (payload.clip_id !== activeClipId) return;
    if (payload.done) { setStreaming(false); return; }
    setResult(prev => prev + payload.delta);
  });
  return () => { unlisten.then(f => f()); };
}, [activeClipId]);
```

### Zustand store pattern
```ts
// Never mutate state directly — use set()
const useClipsStore = create<ClipsState>((set) => ({
  clips: [],
  query: '',
  setClips: (clips) => set({ clips }),
  setQuery: (query) => set({ query }),
}));
```

### IPC calls via lib/ipc.ts
```ts
// All Tauri invoke() calls go through typed wrappers
export const ipc = {
  getClips: (limit: number, offset: number) =>
    invoke<Clip[]>('get_clips', { limit, offset }),
  searchClips: (query: string) =>
    invoke<Clip[]>('search_clips', { query }),
  pinClip: (id: string, pinned: boolean) =>
    invoke<void>('pin_clip', { id, pinned }),
  transformClip: (clipId: string, action: AIAction) =>
    invoke<void>('transform_clip', { clipId, action }),
};
```

## Non-functional targets
| Metric | Target |
|---|---|
| Virtual list scroll (10k items) | ≥ 55 FPS |
| Search debounce | 100 ms |
| Hotkey → popup visible | < 150 ms |

## i18n keys structure
Both `en.json` and `vi.json` must have matching keys:
- `nav.*` — navigation labels
- `clip.*` — clip actions (copy, pin, delete, translate, summarize…)
- `settings.*` — settings page labels
- `ai.*` — AI action names and status messages
- `error.*` — error messages

## Instructions
When asked to implement or review frontend code for ClipMind:
1. Follow the file/component layout above
2. Use TypeScript strict — no `any`, explicit return types on public functions
3. All Tauri IPC calls must go through `lib/ipc.ts` — never call `invoke()` directly in components
4. Use `useClipsStore`, `useSettingsStore`, `useUIStore` — no prop drilling
5. Virtual list is mandatory for any list rendering clips
6. Every user-visible string must use `useTranslation()` — no hardcoded strings
7. Component unit tests with Vitest: render, user interaction, store integration
8. Keep components small (< 150 lines); split into sub-components when larger
