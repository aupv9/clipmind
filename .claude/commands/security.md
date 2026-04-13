# ClipMind — Security Skill

You are auditing and implementing **security measures** for ClipMind, a desktop app that handles clipboard data and API keys.

## Threat model

ClipMind processes sensitive user data (clipboard content, API keys). Key threats:

| Threat | Risk | Mitigation |
|---|---|---|
| API key exposure | API key stored in plaintext | OS keychain via `keyring` crate; never in DB or config files |
| Clipboard data leak | Sensitive clipboard content persisted | User controls history limit; can delete individual clips |
| XSS in WebView | Malicious clipboard content rendered as HTML | CSP `default-src 'self'`; React auto-escapes by default |
| SQL injection | Clipboard content inserted into queries | Parameterized queries only (`?1`, `?2`); never string format |
| IPC privilege escalation | Renderer bypasses Rust validation | All sensitive ops go through Rust commands with input validation |
| Supply chain | Compromised npm/cargo dependency | Lockfiles pinned; Dependabot alerts; minimal dependency count |

## Security architecture

### Content Security Policy (tauri.conf.json)
```json
{
  "security": {
    "csp": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: asset: https://asset.localhost"
  }
}
```
- `default-src 'self'` — no external script loading
- `style-src 'unsafe-inline'` — required for Tailwind; no external stylesheets
- `img-src` — allow data URIs and Tauri asset protocol for clipboard images
- No `script-src 'unsafe-eval'` or `'unsafe-inline'` for scripts

### API key security
```
User input --> set_api_key IPC command --> keyring::set() --> OS Keychain
                                                              (macOS Keychain / Windows Credential Manager / Linux Secret Service)

AI request --> keyring::get() at request time --> Anthropic API header --> dropped from memory
```
- Key is NEVER stored in SQLite `settings` table
- Key is NEVER logged or included in error messages
- Key is NEVER sent to frontend; only `has_api_key` (boolean) is exposed
- `set_api_key` and `has_api_key` are the only keychain IPC commands

### IPC input validation (Rust side)
```rust
// Every command must validate inputs before passing to services
#[tauri::command]
pub async fn search_clips(query: String, storage: State<'_, StorageService>) -> Result<Vec<Clip>, String> {
    // Validate: non-empty, reasonable length
    let query = query.trim().to_string();
    if query.is_empty() || query.len() > 1000 {
        return Err("Invalid search query".to_string());
    }
    storage.search_clips(&query).map_err(|e| e.to_string())
}
```

### Database security
- WAL mode for safe concurrent access
- `PRAGMA foreign_keys=ON` enforced
- All queries parameterized — zero string interpolation in SQL
- `ON DELETE CASCADE` for ai_cache → clips (no orphaned data)

## Security audit checklist

### API key handling
- [ ] API key stored via `keyring` crate (OS keychain)
- [ ] No API key in SQLite, config files, or environment variables
- [ ] `has_api_key` returns boolean only; key value never crosses IPC
- [ ] API key not logged in any error message or debug output
- [ ] API key not included in crash reports or telemetry

### Content Security Policy
- [ ] `default-src 'self'` in `tauri.conf.json`
- [ ] No `unsafe-eval` in `script-src`
- [ ] No external CDN scripts or stylesheets
- [ ] Images restricted to `self`, `data:`, and `asset:` protocol

### Input validation
- [ ] All IPC commands validate input before processing
- [ ] Search queries trimmed and length-limited
- [ ] Clip content length has reasonable maximum
- [ ] AI action type validated against known enum variants
- [ ] Custom AI prompts length-limited

### SQL injection prevention
- [ ] All SQL queries use parameterized bindings (`?1`, `?2`)
- [ ] No `format!()` or string concatenation in SQL
- [ ] FTS5 queries properly escaped (user input as parameter, not in MATCH syntax)

### Dependency security
- [ ] `package-lock.json` and `Cargo.lock` committed
- [ ] Minimal dependency count (no unnecessary packages)
- [ ] No known vulnerabilities (`npm audit`, `cargo audit`)

## Instructions

When asked to audit or implement security in ClipMind:
1. Never store API keys in plaintext — always use OS keychain via `keyring`
2. Never expose API key values over IPC — only expose boolean status
3. All SQL must use parameterized queries; flag any string interpolation as critical
4. Verify CSP in `tauri.conf.json` doesn't allow external scripts
5. All IPC command inputs must be validated in Rust before passing to services
6. Run `npm audit` and `cargo audit` to check for known vulnerabilities
7. Review clipboard content rendering for XSS — ensure React escaping is preserved
8. Never log sensitive data (API keys, full clipboard content in error messages)
