use std::path::PathBuf;
use r2d2::Pool;
use r2d2_sqlite::SqliteConnectionManager;
use crate::error::AppError;
use crate::models::Clip;

pub type DbPool = Pool<SqliteConnectionManager>;

pub struct StorageService {
    pool: DbPool,
}

const MIGRATION_001: &str = include_str!("../../migrations/001_initial.sql");

impl StorageService {
    pub fn new(data_dir: PathBuf) -> Result<Self, AppError> {
        std::fs::create_dir_all(&data_dir)?;
        let db_path = data_dir.join("clipmind.db");
        let manager = SqliteConnectionManager::file(db_path)
            .with_init(|conn| {
                conn.execute_batch("
                    PRAGMA journal_mode=WAL;
                    PRAGMA synchronous=NORMAL;
                    PRAGMA cache_size=-65536;
                    PRAGMA foreign_keys=ON;
                    PRAGMA temp_store=MEMORY;
                ")
            });
        let pool = Pool::builder().max_size(4).build(manager)?;
        let service = StorageService { pool };
        service.run_migrations()?;
        Ok(service)
    }

    #[cfg(test)]
    pub fn new_in_memory() -> Result<Self, AppError> {
        let manager = SqliteConnectionManager::memory()
            .with_init(|conn| {
                conn.execute_batch("
                    PRAGMA journal_mode=WAL;
                    PRAGMA foreign_keys=ON;
                ")
            });
        let pool = Pool::builder().max_size(1).build(manager)?;
        let service = StorageService { pool };
        service.run_migrations()?;
        Ok(service)
    }

    fn run_migrations(&self) -> Result<(), AppError> {
        let conn = self.pool.get()?;
        conn.execute_batch("CREATE TABLE IF NOT EXISTS schema_version (version INTEGER)")?;
        let current: i32 = conn
            .query_row("SELECT COALESCE(MAX(version), 0) FROM schema_version", [], |r| r.get(0))
            .unwrap_or(0);
        let migrations = [MIGRATION_001];
        for (i, sql) in migrations.iter().enumerate() {
            let version = (i + 1) as i32;
            if version > current {
                conn.execute_batch(sql)?;
                conn.execute("INSERT INTO schema_version VALUES (?1)", [version])?;
            }
        }
        Ok(())
    }

    pub fn get_clips(&self, limit: i64, offset: i64) -> Result<Vec<Clip>, AppError> {
        let conn = self.pool.get()?;
        let mut stmt = conn.prepare(
            "SELECT id, content, type, hash, pinned, tags, ai_summary, created_at, used_at
             FROM clips
             ORDER BY pinned DESC, created_at DESC
             LIMIT ?1 OFFSET ?2"
        )?;
        let clips = stmt.query_map([limit, offset], map_row)?.collect::<Result<Vec<_>, _>>()?;
        Ok(clips)
    }

    pub fn search_clips(&self, query: &str) -> Result<Vec<Clip>, AppError> {
        if query.trim().is_empty() {
            return self.get_clips(50, 0);
        }
        let conn = self.pool.get()?;
        let mut stmt = conn.prepare(
            "SELECT c.id, c.content, c.type, c.hash, c.pinned, c.tags, c.ai_summary, c.created_at, c.used_at
             FROM clips c
             JOIN clips_fts ON c.rowid = clips_fts.rowid
             WHERE clips_fts MATCH ?1
             ORDER BY clips_fts.rank, c.created_at DESC
             LIMIT 50"
        )?;
        let clips = stmt.query_map([query], map_row)?.collect::<Result<Vec<_>, _>>()?;
        Ok(clips)
    }

    pub fn insert_clip(&self, clip: &Clip) -> Result<(), AppError> {
        let conn = self.pool.get()?;
        conn.execute(
            "INSERT OR IGNORE INTO clips (id, content, type, hash, pinned, tags, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            rusqlite::params![
                clip.id, clip.content, clip.clip_type, clip.hash,
                clip.pinned as i32,
                serde_json::to_string(&clip.tags).unwrap_or_else(|_| "[]".to_string()),
                clip.created_at,
            ],
        )?;
        Ok(())
    }

    pub fn pin_clip(&self, id: &str, pinned: bool) -> Result<(), AppError> {
        let conn = self.pool.get()?;
        conn.execute(
            "UPDATE clips SET pinned = ?1 WHERE id = ?2",
            rusqlite::params![pinned as i32, id],
        )?;
        Ok(())
    }

    pub fn delete_clip(&self, id: &str) -> Result<(), AppError> {
        let conn = self.pool.get()?;
        conn.execute("DELETE FROM clips WHERE id = ?1", [id])?;
        Ok(())
    }

    pub fn get_setting(&self, key: &str) -> Result<Option<String>, AppError> {
        let conn = self.pool.get()?;
        let result = conn.query_row(
            "SELECT value FROM settings WHERE key = ?1",
            [key],
            |r| r.get(0),
        );
        match result {
            Ok(v) => Ok(Some(v)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(AppError::Database(e)),
        }
    }

    pub fn set_setting(&self, key: &str, value: &str) -> Result<(), AppError> {
        let conn = self.pool.get()?;
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES (?1, ?2)",
            [key, value],
        )?;
        Ok(())
    }

    pub fn get_ai_cache(&self, clip_id: &str, action: &str) -> Result<Option<String>, AppError> {
        let conn = self.pool.get()?;
        let result = conn.query_row(
            "SELECT result FROM ai_cache WHERE clip_id = ?1 AND action = ?2",
            [clip_id, action],
            |r| r.get(0),
        );
        match result {
            Ok(v) => Ok(Some(v)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(AppError::Database(e)),
        }
    }

    pub fn set_ai_cache(&self, clip_id: &str, action: &str, result: &str) -> Result<(), AppError> {
        let conn = self.pool.get()?;
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis() as i64;
        conn.execute(
            "INSERT OR REPLACE INTO ai_cache (clip_id, action, result, created_at) VALUES (?1, ?2, ?3, ?4)",
            rusqlite::params![clip_id, action, result, now],
        )?;
        Ok(())
    }
}

fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Clip> {
    let tags_json: String = row.get(5).unwrap_or_else(|_| "[]".to_string());
    let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();
    Ok(Clip {
        id: row.get(0)?,
        content: row.get(1)?,
        clip_type: row.get(2)?,
        hash: row.get(3)?,
        pinned: row.get::<_, i32>(4)? != 0,
        tags,
        ai_summary: row.get(6)?,
        created_at: row.get(7)?,
        used_at: row.get(8)?,
    })
}
