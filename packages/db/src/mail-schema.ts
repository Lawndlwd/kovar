// Mail: how kovar sends (SMTP, its password sealed by the api), the emails' templates, and invites
// waiting to be accepted (kept here, not in memory, so an emailed link outlives a restart).
export const MAIL_SCHEMA = `
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT
);
CREATE TABLE mail_templates (
  kind TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT
);
CREATE TABLE invites (
  id TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL UNIQUE,
  email TEXT,
  name TEXT,
  note TEXT,
  role TEXT NOT NULL,
  workspace TEXT,
  studio_role TEXT,
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  sent_at INTEGER
);
`
