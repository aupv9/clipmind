# ClipMind — Ship / Release Skill

You are implementing the **release pipeline, packaging, and launch** for ClipMind.

## Release pipeline overview

```
git tag v1.0.0
    ↓
GitHub Actions: release.yml
    ↓ (matrix: ubuntu / macos / windows)
tauri build → sign → upload artifacts
    ├── clipmind_1.0.0_amd64.AppImage   (Linux)
    ├── clipmind_1.0.0_x64.dmg          (macOS, notarized)
    └── clipmind_1.0.0_x64-setup.exe    (Windows, Authenticode signed)
    ↓
GitHub Release (auto-created from tag)
    ↓
tauri-plugin-updater checks GitHub Releases on app start
```

## CI workflow (.github/workflows/ci.yml)

```yaml
name: CI
on: [push, pull_request]
jobs:
  test:
    strategy:
      matrix:
        os: [ubuntu-latest, macos-latest, windows-latest]
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
      - uses: Swatinem/rust-cache@v2          # cache target/
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm' }
      - run: npm ci
      - run: cargo test --manifest-path src-tauri/Cargo.toml
      - run: npm run test                      # Vitest
      - run: npm run lint                      # ESLint + rustfmt check
```

## Release workflow (.github/workflows/release.yml)

```yaml
name: Release
on:
  push:
    tags: ['v*']
jobs:
  build:
    strategy:
      matrix:
        include:
          - os: ubuntu-latest
            args: '--target x86_64-unknown-linux-gnu'
          - os: macos-latest
            args: '--target universal-apple-darwin'
          - os: windows-latest
            args: '--target x86_64-pc-windows-msvc'
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
      - uses: Swatinem/rust-cache@v2
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm' }
      - run: npm ci
      - uses: tauri-apps/tauri-action@v0
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          # macOS notarization
          APPLE_CERTIFICATE: ${{ secrets.APPLE_CERTIFICATE }}
          APPLE_CERTIFICATE_PASSWORD: ${{ secrets.APPLE_CERTIFICATE_PASSWORD }}
          APPLE_SIGNING_IDENTITY: ${{ secrets.APPLE_SIGNING_IDENTITY }}
          APPLE_ID: ${{ secrets.APPLE_ID }}
          APPLE_PASSWORD: ${{ secrets.APPLE_PASSWORD }}
          APPLE_TEAM_ID: ${{ secrets.APPLE_TEAM_ID }}
          # Windows signing
          WINDOWS_CERTIFICATE: ${{ secrets.WINDOWS_CERTIFICATE }}
          WINDOWS_CERTIFICATE_PASSWORD: ${{ secrets.WINDOWS_CERTIFICATE_PASSWORD }}
        with:
          tagName: ${{ github.ref_name }}
          releaseName: ClipMind ${{ github.ref_name }}
          releaseBody: 'See CHANGELOG.md for details.'
          args: ${{ matrix.args }}
```

## Auto-updater (tauri-plugin-updater)

```toml
# src-tauri/Cargo.toml
[dependencies]
tauri-plugin-updater = "2"
```

```rust
// main.rs — check for updates on startup
tauri::Builder::default()
    .plugin(tauri_plugin_updater::Builder::new().build())
    .setup(|app| {
        let handle = app.handle().clone();
        tauri::async_runtime::spawn(async move {
            if let Ok(Some(update)) = handle.updater().check().await {
                // Notify user via system tray or toast
                update.download_and_install(|_, _| {}, || {}).await.ok();
            }
        });
        Ok(())
    })
```

## tauri.conf.json — bundle config

```json
{
  "bundle": {
    "active": true,
    "targets": "all",
    "identifier": "io.clipmind.app",
    "icon": ["icons/32x32.png", "icons/128x128.png", "icons/128x128@2x.png", "icons/icon.icns", "icons/icon.ico"],
    "resources": [],
    "externalBin": [],
    "copyright": "MIT",
    "category": "Utility",
    "shortDescription": "Smart clipboard manager with AI",
    "longDescription": "ClipMind is an open-source, cross-platform clipboard manager with inline AI transforms. Translate, summarize, and rewrite your clipboard content without leaving your current app.",
    "macOS": {
      "minimumSystemVersion": "10.15",
      "entitlements": null,
      "exceptionDomain": "",
      "signingIdentity": null,
      "providerShortName": null
    },
    "windows": {
      "certificateThumbprint": null,
      "digestAlgorithm": "sha256",
      "timestampUrl": ""
    }
  }
}
```

## Bundle size targets
| Asset | Target | How |
|---|---|---|
| Installer | < 10 MB | Tauri (no Electron), Rust release build with `strip = true` |
| RAM idle | < 80 MB | No web server, minimal WebView |
| Startup | < 1s | Lazy load AI service, async migrations |

```toml
# src-tauri/Cargo.toml — optimize release build
[profile.release]
opt-level = "s"     # optimize for size
lto = true
codegen-units = 1
strip = true
panic = "abort"
```

## CHANGELOG generation

```yaml
# In release.yml — generate CHANGELOG from conventional commits
- uses: orhun/git-cliff-action@v2
  with:
    config: cliff.toml
    args: --latest
  env:
    OUTPUT: CHANGES.md
```

Conventional commit prefixes required: `feat:`, `fix:`, `docs:`, `perf:`, `refactor:`, `test:`, `chore:`

## Launch checklist

### README badges
```markdown
[![Downloads](https://img.shields.io/github/downloads/clipmind/clipmind/total)](https://github.com/clipmind/clipmind/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/clipmind/clipmind/actions/workflows/ci.yml/badge.svg)](...)
```

### Product Hunt kit
- Icon: 240×240 PNG, transparent background
- Screenshots: 5 images showing hotkey popup, AI translate, search, settings, tray menu
- Tagline: < 60 characters — e.g. "Smart clipboard manager with AI — free & open source"
- First comment: explain BYOK model and privacy focus

### Post timing
- Product Hunt: Thursday launch for max votes
- HN Show HN: Tuesday 9am PST
- r/opensource: same day as PH launch

## Instructions
When asked to implement or review release/ship code for ClipMind:
1. Always use matrix builds for all 3 platforms (ubuntu, macos, windows)
2. Never skip code signing — unsigned Windows apps get flagged by Defender
3. macOS requires both signing (Developer ID) and notarization (Apple servers)
4. Auto-updater must be configured before v1.0 — users will have it installed
5. Version bumps: update `tauri.conf.json` version AND `src-tauri/Cargo.toml` version AND `package.json` version together
6. Tag format: `v1.0.0` (semver, v-prefix) — this triggers the release workflow
7. Rust release profile must use `strip = true` and `opt-level = "s"` to stay under 10MB
8. Test installers on clean VMs before each release — not just in CI
