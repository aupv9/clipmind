# ClipMind — Performance Skill

You are profiling and optimizing **performance** for ClipMind across all layers.

## Performance targets

| Metric | Target | How to measure |
|---|---|---|
| Hotkey to popup | < 150 ms | Timestamp in Rust command → timestamp in React mount |
| FTS5 search (10k clips) | < 50 ms | `std::time::Instant` around search query |
| Insert clip | < 10 ms | `std::time::Instant` around INSERT + prune |
| AI first token | < 2 s | Time from `transform_clip` call to first `ai-chunk` event |
| Virtual list scroll (10k) | >= 55 FPS | Chrome DevTools Performance tab |
| RAM idle | < 80 MB | OS Activity Monitor / Task Manager / htop |
| Installer size | < 10 MB | `ls -lh` on release build artifacts |
| App startup | < 1 s | Time from process launch to window visible |

## Optimization strategies by layer

### Rust backend

#### SQLite performance
```sql
-- Run on every connection open
PRAGMA journal_mode=WAL;      -- concurrent reads
PRAGMA synchronous=NORMAL;    -- safe + faster than FULL
PRAGMA cache_size=-64000;     -- 64 MB page cache
PRAGMA temp_store=MEMORY;     -- temp tables in RAM
PRAGMA foreign_keys=ON;
```

#### Connection pooling
- Use `r2d2_sqlite` connection pool (min 1, max 4 connections)
- Never create ad-hoc connections; always get from pool
- WAL mode enables concurrent reads from multiple pool connections

#### Clipboard watcher
- Poll interval: **400 ms** (balance between latency and CPU)
- SHA256 dedup: compute hash only once, compare with last hash
- Type detection: run regex only if hash is new (not on every poll)

#### History limit pruning
```sql
-- Run after every insert; must complete < 20 ms
DELETE FROM clips
WHERE pinned = 0
  AND id NOT IN (
    SELECT id FROM clips WHERE pinned = 0
    ORDER BY created_at DESC LIMIT ?1
  );
```

#### Release build optimization
```toml
[profile.release]
opt-level = "s"       # optimize for size (< 10 MB target)
lto = true            # link-time optimization
codegen-units = 1     # single codegen unit for better optimization
strip = true          # strip debug symbols
panic = "abort"       # smaller binary, no unwinding
```

### React frontend

#### Virtual list (critical for 10k+ clips)
```tsx
const virtualizer = useVirtualizer({
  count: clips.length,
  getScrollElement: () => parentRef.current,
  estimateSize: () => 64,   // fixed row height for best perf
  overscan: 5,              // render 5 extra rows above/below
});
```
- Never render all clips as DOM nodes
- Fixed row height (64px) avoids expensive measurement
- Overscan 5 prevents flicker during fast scroll

#### Search debounce
- 100 ms debounce before IPC call
- Clear previous results immediately when query changes
- Show loading state during debounce gap

#### React rendering
- Zustand selectors: subscribe to specific fields, not entire store
- `React.memo` on ClipCard to prevent re-renders of unchanged items
- Avoid creating new objects/arrays in render (stable references)

#### Bundle size
- Tree-shaking via Vite (ES modules)
- No heavy libraries (no moment.js, no lodash full import)
- Code splitting for Settings page (lazy import)

### AI service

#### Streaming
- SSE streaming: tokens appear immediately, no waiting for full response
- Buffer partial SSE chunks; emit only complete `data:` lines
- Semaphore(3): prevent queueing more than 3 concurrent API calls

#### Caching
- `ai_cache` table eliminates redundant API calls
- Check cache BEFORE acquiring semaphore permit
- Cache key: `(clip_id, action_name)` — deterministic for same content+action

## Profiling commands

```bash
# Measure Rust binary size
ls -lh src-tauri/target/release/clipmind

# Profile Rust compilation time
cargo build --manifest-path src-tauri/Cargo.toml --release --timings

# Check SQLite query performance (insert 10k rows, time search)
cargo test --manifest-path src-tauri/Cargo.toml perf -- --nocapture

# Profile frontend bundle size
npx vite build --report
du -sh dist/

# Measure RAM usage
# macOS: Activity Monitor → ClipMind
# Linux: htop or ps aux | grep clipmind
# Windows: Task Manager → Details → clipmind.exe
```

## Anti-patterns to avoid

| Anti-pattern | Why it's bad | Correct approach |
|---|---|---|
| Rendering all clips as DOM nodes | Crashes browser at 10k+ items | Use `@tanstack/react-virtual` |
| `SELECT *` without LIMIT | Returns entire DB into memory | Always use LIMIT/OFFSET |
| Subscribing to entire Zustand store | Re-renders on any state change | Use selectors: `useStore(s => s.field)` |
| Creating connections per query | Connection overhead per request | Use r2d2 connection pool |
| Awaiting full AI response | User waits seconds with no feedback | Stream via SSE, emit per-token |
| Rehashing on every poll cycle | CPU waste when clipboard unchanged | Compare with last hash first |

## Instructions

When asked to optimize performance in ClipMind:
1. Measure before optimizing — get baseline numbers for the specific metric
2. Verify SQLite PRAGMAs are set on every connection (WAL, cache_size, synchronous)
3. Virtual list is non-negotiable for clip lists — always use react-virtual
4. Check Zustand selectors subscribe to minimal state slices
5. AI responses must stream — never buffer full response before showing
6. History limit prune must run after insert, not on a timer
7. Release builds must use `opt-level = "s"`, `lto = true`, `strip = true`
8. Write performance tests with timing assertions (< 50 ms for search, etc.)
