-- init_db.sql
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  reporter_name TEXT,
  class TEXT,
  description TEXT,
  predicted_label TEXT,
  confirmed_label TEXT,
  confidence REAL,
  photo_filename TEXT,
  lat REAL,
  lon REAL,
  created_at TEXT
);
