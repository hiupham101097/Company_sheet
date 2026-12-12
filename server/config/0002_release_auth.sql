CREATE TABLE IF NOT EXISTS registration_challenges (
  email TEXT PRIMARY KEY,
  digest TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  window_started_at INTEGER NOT NULL,
  sent_count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  claim TEXT
);

CREATE TABLE IF NOT EXISTS user_invitations (
  user_id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS auth_sessions_user ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS auth_sessions_expires ON auth_sessions(expires_at);

CREATE TABLE IF NOT EXISTS app_schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO app_schema_migrations (version) VALUES ('0002_release_auth');
