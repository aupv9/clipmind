# ClipMind — Project Setup Skill

You are scaffolding and configuring the **initial project structure** for ClipMind (Phase 0, Week 1).

## Prerequisites
```bash
# Required tools
rustup (stable channel)
node >= 20 LTS
cargo install tauri-cli@^2
cargo install tauri-specta-cli   # type-gen for IPC
```

## Scaffold commands
```bash
# 1. Create Tauri + React + TypeScript project
cargo create-tauri-app clipmind --template react-ts
cd clipmind

# 2. Install frontend dependencies
npm install
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
npm install @shadcn/ui @tanstack/react-virtual
npm install zustand i18next react-i18next
npm install -D vitest @testing-library/react @testing-library/jest-dom
npm install -D playwright

# 3. Rust dependencies (src-tauri/Cargo.toml)
# [dependencies]
# arboard = "3"
# rusqlite = { version = "0.31", features = ["bundled"] }
# r2d2 = "0.8"
# r2d2_sqlite = "0.24"
# reqwest = { version = "0.12", features = ["json", "stream"] }
# tokio = { version = "1", features = ["full"] }
# serde = { version = "1", features = ["derive"] }
# serde_json = "1"
# uuid = { version = "1", features = ["v4"] }
# sha2 = "0.10"
# hex = "0.4"
# once_cell = "1"
# tauri-plugin-global-shortcut = "2"
# tauri-plugin-updater = "2"
```

## tauri.conf.json — required allowlist
```json
{
  "productName": "ClipMind",
  "version": "0.1.0",
  "identifier": "io.clipmind.app",
  "build": {
    "beforeDevCommand": "npm run dev",
    "beforeBuildCommand": "npm run build",
    "devUrl": "http://localhost:1420",
    "frontendDist": "../dist"
  },
  "app": {
    "windows": [{
      "title": "ClipMind",
      "width": 800,
      "height": 600,
      "resizable": true,
      "fullscreen": false
    }],
    "security": {
      "csp": "default-src 'self'; style-src 'self' 'unsafe-inline'"
    }
  },
  "bundle": {
    "active": true,
    "targets": "all",
    "icon": ["icons/32x32.png", "icons/128x128.png", "icons/icon.icns", "icons/icon.ico"]
  }
}
```

## Expected repository structure after setup
```
clipmind/
├── .claude/commands/          ← Claude skills (this directory)
├── .github/workflows/
│   ├── ci.yml
│   └── release.yml
├── src-tauri/
│   ├── Cargo.toml
│   ├── Cargo.lock
│   ├── tauri.conf.json
│   ├── icons/
│   ├── migrations/
│   │   └── 001_initial.sql
│   └── src/
│       ├── main.rs
│       ├── lib.rs
│       ├── error.rs
│       ├── commands/
│       │   ├── mod.rs
│       │   ├── clips.rs
│       │   ├── ai.rs
│       │   └── settings.rs
│       └── services/
│           ├── mod.rs
│           ├── clipboard.rs
│           ├── storage.rs
│           └── ai.rs
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── store/
│   │   ├── clips.ts
│   │   ├── settings.ts
│   │   └── ui.ts
│   ├── components/
│   │   ├── HistoryPanel/
│   │   ├── QuickLauncher/
│   │   ├── ActionMenu/
│   │   └── Settings/
│   ├── lib/
│   │   ├── ipc.ts
│   │   ├── utils.ts
│   │   └── i18n.ts
│   └── locales/
│       ├── en.json
│       └── vi.json
├── tests/
│   ├── unit/
│   └── e2e/
├── package.json
├── vite.config.ts
└── tailwind.config.ts
```

## Phase 0 done criteria
- [ ] `npm run tauri dev` starts without errors on current machine
- [ ] GitHub Actions CI runs green on push (ubuntu, macos, windows)
- [ ] Zustand stores scaffolded (clipsStore, settingsStore, uiStore)
- [ ] Vitest runs with 0 failing tests (can have 0 tests initially)
- [ ] Tailwind + shadcn/ui renders a test component
- [ ] SQLite migrations run on startup (empty DB created)
- [ ] IPC type-gen produces `src/lib/ipc.ts` (even if empty commands)

## Instructions
When asked to set up or scaffold ClipMind:
1. Use `cargo create-tauri-app` with `--template react-ts` — do not hand-write the Tauri boilerplate
2. Install all listed npm and Cargo dependencies at once — avoid incremental installs
3. Create the full directory structure (empty files are fine) before implementing logic
4. CI must run on all 3 OS from day 1 — do not defer this
5. Tailwind must be configured with shadcn/ui before any component work starts
6. The `migrations/001_initial.sql` must contain the full schema from the database skill
7. Verify `tauri dev` runs before committing — broken dev setup blocks everyone
