CREATE TABLE IF NOT EXISTS admin_users (
  username TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS license_keys (
  id TEXT PRIMARY KEY,
  key_hash TEXT UNIQUE NOT NULL,
  key_mask TEXT NOT NULL,
  tier TEXT NOT NULL,
  duration_days INTEGER,
  status TEXT NOT NULL DEFAULT 'unused',
  note TEXT DEFAULT '',
  batch_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  activated_at INTEGER,
  expires_at INTEGER,
  device_id TEXT,
  device_info TEXT,
  last_verified_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_license_status ON license_keys(status);
CREATE INDEX IF NOT EXISTS idx_license_created ON license_keys(created_at DESC);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  key_id TEXT,
  device_id TEXT,
  ip TEXT,
  detail TEXT,
  created_at INTEGER NOT NULL
);
