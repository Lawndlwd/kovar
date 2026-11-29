// Emails a studio sends to people outside it: its contacts (each with its own unsubscribe link), the
// templates it writes, and every email sent (what, to whom, by whom, and whether it went out).
export const OUTREACH_SCHEMA = `
CREATE TABLE contacts (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE,
  name TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  note TEXT NOT NULL DEFAULT '',
  unsubscribe_token TEXT NOT NULL UNIQUE,
  unsubscribed_at INTEGER,
  created_at INTEGER NOT NULL,
  created_by TEXT,
  UNIQUE (studio_id, email)
);
CREATE TABLE email_templates (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT
);
CREATE INDEX idx_email_templates_studio ON email_templates(studio_id);
CREATE TABLE email_sends (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL,
  batch_id TEXT NOT NULL,
  template_name TEXT NOT NULL,
  contact_id TEXT,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL,
  error TEXT,
  sent_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  sent_at INTEGER
);
CREATE INDEX idx_email_sends_studio ON email_sends(studio_id, created_at);
`
