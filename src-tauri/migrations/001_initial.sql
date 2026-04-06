CREATE TABLE IF NOT EXISTS clips (
  id         TEXT PRIMARY KEY,
  content    TEXT NOT NULL,
  type       TEXT NOT NULL DEFAULT 'text',
  hash       TEXT NOT NULL UNIQUE,
  pinned     INTEGER NOT NULL DEFAULT 0,
  tags       TEXT NOT NULL DEFAULT '[]',
  ai_summary TEXT,
  created_at INTEGER NOT NULL,
  used_at    INTEGER
);

CREATE VIRTUAL TABLE IF NOT EXISTS clips_fts USING fts5(
  content,
  content=clips,
  content_rowid=rowid
);

CREATE TRIGGER IF NOT EXISTS clips_ai AFTER INSERT ON clips BEGIN
  INSERT INTO clips_fts(rowid, content) VALUES (new.rowid, new.content);
END;

CREATE TRIGGER IF NOT EXISTS clips_ad AFTER DELETE ON clips BEGIN
  INSERT INTO clips_fts(clips_fts, rowid, content) VALUES ('delete', old.rowid, old.content);
END;

CREATE TRIGGER IF NOT EXISTS clips_au AFTER UPDATE ON clips BEGIN
  INSERT INTO clips_fts(clips_fts, rowid, content) VALUES ('delete', old.rowid, old.content);
  INSERT INTO clips_fts(rowid, content) VALUES (new.rowid, new.content);
END;

CREATE TABLE IF NOT EXISTS ai_cache (
  clip_id    TEXT NOT NULL,
  action     TEXT NOT NULL,
  result     TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (clip_id, action),
  FOREIGN KEY (clip_id) REFERENCES clips(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Default settings
INSERT OR IGNORE INTO settings (key, value) VALUES ('hotkey', '"Ctrl+Shift+V"');
INSERT OR IGNORE INTO settings (key, value) VALUES ('history_limit', '5000');
INSERT OR IGNORE INTO settings (key, value) VALUES ('language', '"en"');
INSERT OR IGNORE INTO settings (key, value) VALUES ('theme', '"system"');
