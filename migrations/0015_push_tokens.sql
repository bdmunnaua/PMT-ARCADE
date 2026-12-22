-- Phone push notifications (Android app, Firebase Cloud Messaging): one row per installed app.
CREATE TABLE push_tokens (
  token         TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users (id),
  platform      TEXT NOT NULL DEFAULT 'android',
  created_at    INTEGER NOT NULL,
  last_seen_at  INTEGER NOT NULL
);
CREATE INDEX idx_push_tokens_user ON push_tokens (user_id, last_seen_at);
