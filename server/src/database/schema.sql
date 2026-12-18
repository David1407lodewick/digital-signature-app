PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 password_hash TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS public_keys (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 label TEXT NOT NULL,
 fingerprint TEXT NOT NULL UNIQUE,
 jwk_json TEXT NOT NULL,
 pem TEXT,
 curve TEXT NOT NULL CHECK(curve='P-256'),
 created_at TEXT NOT NULL DEFAULT (datetime('now')),
 revoked_at TEXT
);
CREATE TABLE IF NOT EXISTS document_signatures (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 public_key_id INTEGER REFERENCES public_keys(id) ON DELETE SET NULL,
 document_name TEXT NOT NULL,
 document_hash TEXT NOT NULL,
 signature_r TEXT NOT NULL,
 signature_s TEXT NOT NULL,
 signed_at TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS activity_logs (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 action TEXT NOT NULL,
 document_name TEXT,
 detail TEXT,
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_keys_user ON public_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_signatures_user ON document_signatures(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_user_created ON activity_logs(user_id, created_at DESC);
