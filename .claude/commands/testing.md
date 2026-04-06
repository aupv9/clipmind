# ClipMind — Testing Skill

You are writing or reviewing **tests** for ClipMind across all layers: Rust unit tests, React unit tests, integration tests, and E2E tests.

## Test pyramid

| Layer | Tool | Coverage target | What to test |
|---|---|---|---|
| Unit (Rust) | `cargo test` | 80%+ | StorageService, type detection, AI prompt building |
| Unit (React) | Vitest | 70%+ | Store actions, utility functions, component render |
| Integration | `cargo test` + SQLite in-mem | 60%+ | Command handlers, full IPC flow |
| E2E | Playwright + Tauri driver | Key flows | Hotkey, search, AI action, settings save |

## Critical test cases

### Clipboard capture
```rust
#[test]
fn test_dedup_same_content() {
    let storage = StorageService::new_in_memory().unwrap();
    let hash = sha256_hex("hello world");
    storage.insert_clip(&Clip::new("hello world", &hash)).unwrap();
    let result = storage.insert_clip(&Clip::new("hello world", &hash));
    // Second insert should be silently ignored (INSERT OR IGNORE)
    assert!(result.is_ok());
    assert_eq!(storage.get_clips(10, 0).unwrap().len(), 1);
}

#[test]
fn test_type_detection_url() {
    assert_eq!(detect_type("https://github.com/clipmind"), ClipType::Url);
    assert_eq!(detect_type("http://localhost:3000"), ClipType::Url);
}

#[test]
fn test_type_detection_email() {
    assert_eq!(detect_type("user@example.com"), ClipType::Email);
}

#[test]
fn test_clip_appears_within_600ms() {
    // Integration: copy text → poll DB for 600ms
    // This test requires the watcher to be running
}
```

### AI service
```rust
#[test]
fn test_ai_prompt_translate_vi_en() {
    let clip = "Xin chào thế giới";
    let prompt = AIAction::TranslateViEn.build_prompt(clip);
    assert!(prompt.contains("Translate to English"));
    assert!(prompt.contains(clip));
}

#[test]
fn test_ai_cache_hit_skips_api() {
    let storage = StorageService::new_in_memory().unwrap();
    storage.set_ai_cache("clip-1", "summarize", "cached result").unwrap();
    // transform_clip should return cached result without calling Anthropic
    let result = storage.get_ai_cache("clip-1", "summarize").unwrap();
    assert_eq!(result, Some("cached result".to_string()));
}

#[test]
fn test_no_api_key_returns_error() {
    // Without keychain entry, transform_clip should return descriptive error
    let result = get_api_key_from_keychain();
    // Should be Err, not panic
    assert!(result.is_err());
}
```

### Performance
```rust
#[test]
fn test_fts5_search_under_50ms() {
    let storage = StorageService::new_in_memory().unwrap();
    // Insert 10,000 clips
    for i in 0..10_000 {
        storage.insert_clip(&Clip::new(&format!("test content {i}"), &uuid())).unwrap();
    }
    let start = std::time::Instant::now();
    let results = storage.search_clips("test content").unwrap();
    assert!(start.elapsed().as_millis() < 50, "Search too slow");
    assert!(!results.is_empty());
}
```

## React unit tests (Vitest)

```tsx
// ClipCard.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { ClipCard } from './ClipCard';

test('renders clip content truncated to 120 chars', () => {
  const longContent = 'a'.repeat(200);
  render(<ClipCard clip={{ id: '1', content: longContent, type: 'text', pinned: false, tags: [], ai_summary: null, created_at: Date.now(), used_at: null }} />);
  expect(screen.getByText(/a{120}/)).toBeInTheDocument();
});

test('pin button calls ipc.pinClip', async () => {
  const spy = vi.spyOn(ipc, 'pinClip').mockResolvedValue(undefined);
  render(<ClipCard clip={mockClip} />);
  fireEvent.click(screen.getByRole('button', { name: /pin/i }));
  expect(spy).toHaveBeenCalledWith(mockClip.id, true);
});
```

```ts
// clipsStore.test.ts
import { useClipsStore } from './clips';

test('setClips replaces clip list', () => {
  const { setClips, clips } = useClipsStore.getState();
  setClips([mockClip]);
  expect(useClipsStore.getState().clips).toHaveLength(1);
});
```

## E2E tests (Playwright)

```ts
// tests/e2e/clipboard.spec.ts
test('hotkey opens launcher', async ({ page }) => {
  // Press Ctrl+Shift+V
  await page.keyboard.press('Control+Shift+V');
  await expect(page.locator('[data-testid="quick-launcher"]')).toBeVisible({ timeout: 150 });
});

test('search filters clips', async ({ page }) => {
  await page.keyboard.press('Control+Shift+V');
  await page.fill('[data-testid="search-bar"]', 'github');
  await page.waitForTimeout(150); // debounce
  const cards = page.locator('[data-testid="clip-card"]');
  for (const card of await cards.all()) {
    expect(await card.textContent()).toContain('github');
  }
});

test('AI translate action returns result', async ({ page }) => {
  // Right-click first clip → Translate VI→EN
  await page.locator('[data-testid="clip-card"]').first().click({ button: 'right' });
  await page.click('[data-testid="action-translate-vi-en"]');
  // Wait for streaming to complete (done=true)
  await expect(page.locator('[data-testid="ai-result"]')).not.toBeEmpty({ timeout: 5000 });
});

test('settings: save API key persists', async ({ page }) => {
  await page.goto('/settings');
  await page.fill('[data-testid="api-key-input"]', 'sk-ant-test-key');
  await page.click('[data-testid="save-api-key"]');
  await page.reload();
  // Input should show masked value, hasApiKey should return true
  await expect(page.locator('[data-testid="api-key-status"]')).toHaveText('API key saved');
});
```

## Test setup

### Rust (SQLite in-memory)
```rust
impl StorageService {
    pub fn new_in_memory() -> Result<Self> {
        let conn = Connection::open_in_memory()?;
        let service = StorageService { pool: /* in-mem pool */ };
        service.run_migrations()?;
        Ok(service)
    }
}
```

### Vitest config (vite.config.ts)
```ts
test: {
  environment: 'jsdom',
  setupFiles: ['./tests/setup.ts'],
  globals: true,
}
```

### Mock Tauri invoke in Vitest
```ts
// tests/setup.ts
vi.mock('@tauri-apps/api/tauri', () => ({
  invoke: vi.fn(),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(() => Promise.resolve(() => {})),
}));
```

## Instructions
When asked to write or review tests for ClipMind:
1. Rust unit tests use `StorageService::new_in_memory()` — never use a real file
2. Test the dedup logic explicitly (same hash → single clip in DB)
3. Performance tests must assert timing with `< 50ms` for search, `< 600ms` for capture
4. React component tests use `@testing-library/react` — query by role/label, not by class
5. Mock `@tauri-apps/api/tauri` and `@tauri-apps/api/event` in all Vitest tests
6. E2E tests run against a real Tauri instance — do not mock IPC in E2E
7. All 3 AI error states must have tests: no API key, 429 rate limit, network offline
8. CI runs: `cargo test` + `npm run test` on ubuntu-latest, macos-latest, windows-latest
