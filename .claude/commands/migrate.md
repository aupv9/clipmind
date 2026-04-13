# ClipMind — Database Migration Skill

You are creating and managing **SQLite database migrations** for ClipMind.

## Migration system

### How it works
```
src-tauri/migrations/
  001_initial.sql        Full schema: clips, clips_fts, ai_cache, settings
  002_add_feature.sql    Next migration (example)
  ...

src-tauri/src/services/storage.rs
  MIGRATIONS array → include_str!() for each file
  run_migrations() → compare schema_version → run new ones in order
```

### Migration runner (Rust)
```rust
const MIGRATIONS: &[&str] = &[
    include_str!("../../migrations/001_initial.sql"),
    // Add new migrations here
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

## Current schema (migration 001)

```sql
-- clips: main storage
CREATE TABLE clips (
  id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  type TEXT NOT NULL,
  hash TEXT NOT NULL UNIQUE,
  pinned INTEGER DEFAULT 0,
  tags TEXT DEFAULT '[]',
  ai_summary TEXT,
  created_at INTEGER NOT NULL,
  used_at INTEGER
);

-- clips_fts: full-text search (synced via triggers)
CREATE VIRTUAL TABLE clips_fts USING fts5(content, content=clips, content_rowid=rowid);

-- 3 triggers for FTS sync (INSERT, DELETE, UPDATE)

-- ai_cache: AI result cache (cascade delete with clips)
CREATE TABLE ai_cache (
  clip_id TEXT NOT NULL,
  action TEXT NOT NULL,
  result TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (clip_id, action),
  FOREIGN KEY (clip_id) REFERENCES clips(id) ON DELETE CASCADE
);

-- settings: key-value store
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
```

## Creating a new migration

### Step-by-step

1. **Create SQL file**: `src-tauri/migrations/NNN_description.sql`
   - Number sequentially: `002`, `003`, etc.
   - Name descriptively: `002_add_favorites.sql`, `003_add_clip_source.sql`

2. **Write migration SQL**:
   ```sql
   -- 002_add_favorites.sql
   ALTER TABLE clips ADD COLUMN favorite INTEGER DEFAULT 0;
   CREATE INDEX idx_clips_favorite ON clips(favorite) WHERE favorite = 1;
   ```

3. **Register in Rust**: Add to `MIGRATIONS` array in `services/storage.rs`:
   ```rust
   const MIGRATIONS: &[&str] = &[
       include_str!("../../migrations/001_initial.sql"),
       include_str!("../../migrations/002_add_favorites.sql"),
   ];
   ```

4. **Test**: Run `cargo test` to verify migration applies cleanly on fresh + existing DBs

### SQLite migration constraints

SQLite has limited `ALTER TABLE` support. You CAN:
- `ALTER TABLE x ADD COLUMN y` (add new columns)
- `CREATE TABLE`, `CREATE INDEX`, `CREATE TRIGGER`
- `INSERT`, `UPDATE`, `DELETE` (data migrations)

You CANNOT directly:
- `ALTER TABLE x DROP COLUMN y` (use table rebuild instead)
- `ALTER TABLE x RENAME COLUMN y` (SQLite 3.25+ only)
- `ALTER TABLE x ALTER COLUMN y` (no type changes)

### Table rebuild pattern (for destructive changes)
```sql
-- Rename old table, create new, copy data, drop old
ALTER TABLE clips RENAME TO clips_old;
CREATE TABLE clips ( /* new schema */ );
INSERT INTO clips SELECT /* matching columns */ FROM clips_old;
DROP TABLE clips_old;

-- Rebuild FTS5 index
INSERT INTO clips_fts(clips_fts) VALUES('rebuild');
```

## Rules

- **Never** ALTER TABLE in application code; always through migration files
- **Never** modify an existing migration file; create a new one
- Migrations must be **idempotent-safe** — the runner skips already-applied versions
- Always use **parameterized queries** in data migrations
- FTS5 changes require rebuilding the virtual table: `INSERT INTO clips_fts(clips_fts) VALUES('rebuild')`
- Test migrations on both fresh DB and DB with existing data
- Default values required for new columns (existing rows need valid data)

## Instructions

When asked to create or modify a database migration for ClipMind:
1. Create a new numbered SQL file in `src-tauri/migrations/`; never modify existing ones
2. Add `include_str!()` entry to the `MIGRATIONS` array in `services/storage.rs`
3. New columns must have DEFAULT values (existing rows must remain valid)
4. If modifying FTS5-indexed content, rebuild the FTS index
5. If adding triggers, verify they don't conflict with existing ones
6. Test on fresh DB (`StorageService::new_in_memory()`) and with existing data
7. For destructive changes (drop column, rename), use the table rebuild pattern
8. Update `models.rs` and `ipc.ts` if the schema change affects the Clip struct
