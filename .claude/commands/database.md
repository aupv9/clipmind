# ClipMind — Database Skill

You are working with the **SQLite + FTS5** database layer for ClipMind.

## Schema

```sql
-- Main clips table
CREATE TABLE clips (
  id         TEXT PRIMARY KEY,          -- UUID v4
  content    TEXT NOT NULL,
  type       TEXT NOT NULL,             -- text|url|email|code|image_path
  hash       TEXT NOT NULL UNIQUE,      -- SHA256(trim(content)) for dedup
  pinned     INTEGER DEFAULT 0,         -- 0=false, 1=true
  tags       TEXT DEFAULT '[]',         -- JSON array of strings
  ai_summary TEXT,                      -- cached AI result (short)
  created_at INTEGER NOT NULL,          -- Unix timestamp ms
  used_at    INTEGER                    -- last paste/copy time, Unix ms
);

-- FTS5 virtual table for full-text search
CREATE VIRTUAL TABLE clips_fts USING fts5(
  content,
  content=clips,
  content_rowid=rowid
);

-- Triggers to keep FTS5 in sync
CREATE TRIGGER clips_ai AFTER INSERT ON clips BEGIN
  INSERT INTO clips_fts(rowid, content) VALUES (new.rowid, new.content);
END;
CREATE TRIGGER clips_ad AFTER DELETE ON clips BEGIN
  INSERT INTO clips_fts(clips_fts, rowid, content) VALUES ('delete', old.rowid, old.content);
END;
CREATE TRIGGER clips_au AFTER UPDATE ON clips BEGIN
  INSERT INTO clips_fts(clips_fts, rowid, content) VALUES ('delete', old.rowid, old.content);
  INSERT INTO clips_fts(rowid, content) VALUES (new.rowid, new.content);
END;

-- AI result cache
CREATE TABLE ai_cache (
  clip_id    TEXT NOT NULL,
  action     TEXT NOT NULL,             -- translate_vi_en|translate_en_vi|summarize|rewrite_formal|fix_grammar|custom
  result     TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (clip_id, action),
  FOREIGN KEY (clip_id) REFERENCES clips(id) ON DELETE CASCADE
);

-- App settings (key-value)
CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL                   -- JSON-encoded value
);
```

## Performance configuration
```sql
-- Run on every connection open
PRAGMA journal_mode=WAL;      -- concurrent reads without blocking writes
PRAGMA synchronous=NORMAL;    -- safe + faster than FULL
PRAGMA cache_size=-64000;     -- 64 MB page cache
PRAGMA foreign_keys=ON;
PRAGMA temp_store=MEMORY;
```

## Key queries

### Paginated clip list (pinned first)
```sql
SELECT id, content, type, pinned, tags, ai_summary, created_at, used_at
FROM clips
ORDER BY pinned DESC, created_at DESC
LIMIT ?1 OFFSET ?2;
```

### Full-text search with BM25 ranking
```sql
SELECT c.id, c.content, c.type, c.pinned, c.tags, c.created_at,
       clips_fts.rank
FROM clips c
JOIN clips_fts ON c.rowid = clips_fts.rowid
WHERE clips_fts MATCH ?1
ORDER BY clips_fts.rank, c.created_at DESC
LIMIT 50;
```
FTS5 supports: `AND`, `OR`, `NOT`, prefix (`clip*`), phrase (`"exact match"`).

### Insert clip (dedup handled by UNIQUE hash)
```sql
INSERT OR IGNORE INTO clips (id, content, type, hash, created_at)
VALUES (?1, ?2, ?3, ?4, ?5);
```

### Enforce history limit (prune old non-pinned clips)
```sql
DELETE FROM clips
WHERE pinned = 0
  AND id NOT IN (
    SELECT id FROM clips
    WHERE pinned = 0
    ORDER BY created_at DESC
    LIMIT ?1  -- user-configured limit: 100–50000
  );
```

### AI cache lookup
```sql
SELECT result FROM ai_cache
WHERE clip_id = ?1 AND action = ?2;
```

### Settings get/set
```sql
SELECT value FROM settings WHERE key = ?1;
INSERT OR REPLACE INTO settings (key, value) VALUES (?1, ?2);
```

## Migration pattern (Rust)
```rust
// Embed SQL files — run in order on startup
const MIGRATIONS: &[&str] = &[
    include_str!("../migrations/001_initial.sql"),
    include_str!("../migrations/002_add_tags.sql"),
];

pub fn run_migrations(conn: &Connection) -> Result<()> {
    conn.execute_batch("CREATE TABLE IF NOT EXISTS schema_version (version INTEGER)")?;
    let current: i32 = conn.query_row(
        "SELECT COALESCE(MAX(version), 0) FROM schema_version", [], |r| r.get(0)
    )?;
    for (i, sql) in MIGRATIONS.iter().enumerate() {
        let version = (i + 1) as i32;
        if version > current {
            conn.execute_batch(sql)?;
            conn.execute("INSERT INTO schema_version VALUES (?1)", [version])?;
        }
    }
    Ok(())
}
```

## Clip type detection heuristics
```rust
pub fn detect_type(content: &str) -> ClipType {
    let trimmed = content.trim();
    if URL_REGEX.is_match(trimmed) { return ClipType::Url; }
    if EMAIL_REGEX.is_match(trimmed) { return ClipType::Email; }
    // Code heuristic: high density of special chars
    let special = trimmed.chars().filter(|c| "{}[]();=><|&".contains(*c)).count();
    if special as f32 / trimmed.len() as f32 > 0.05 { return ClipType::Code; }
    ClipType::Text
}
```

## Non-functional targets
| Metric | Target |
|---|---|
| FTS5 search | < 50 ms |
| Insert clip | < 10 ms |
| History limit prune | < 20 ms |
| DB file size (50k clips) | < 100 MB |

## Instructions
When asked to implement or review database code for ClipMind:
1. Never use raw string interpolation in SQL — always use parameterized queries (`?1`, `?2`)
2. Run WAL mode and other PRAGMAs on every new connection
3. Use `INSERT OR IGNORE` for clips — dedup is handled by `UNIQUE hash` constraint
4. FTS5 sync must be handled by triggers, not application code
5. All schema changes go through the migration system — never ALTER TABLE in application code
6. Test FTS5 queries with: AND/OR/NOT operators, prefix search, phrase search, special characters
7. The history limit prune must run after every insert to stay within user's configured limit
8. `ai_cache` uses `ON DELETE CASCADE` — deleting a clip auto-removes its cached AI results
