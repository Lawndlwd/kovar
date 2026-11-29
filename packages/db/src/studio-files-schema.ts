// A studio's Library (its files, kept in S3 or, without a bucket, on the server's disk) and its
// sprints (a goal over a few weeks, with the pieces made for it).
export const STUDIO_FILES_SCHEMA = `
CREATE TABLE studio_folders (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (studio_id, name)
);

CREATE TABLE studio_files (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  folder_id TEXT REFERENCES studio_folders(id) ON DELETE SET NULL,
  piece_id TEXT REFERENCES pieces(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  storage TEXT NOT NULL,
  key TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'uploading',
  uploaded_by TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_studio_files_studio ON studio_files(studio_id, created_at);
CREATE INDEX idx_studio_files_piece ON studio_files(piece_id);

CREATE TABLE sprints (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  starts TEXT NOT NULL,
  ends TEXT NOT NULL,
  goal TEXT NOT NULL DEFAULT '',
  target INTEGER,
  target_label TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE sprint_counts (
  sprint_id TEXT NOT NULL REFERENCES sprints(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  value INTEGER NOT NULL,
  by TEXT NOT NULL,
  PRIMARY KEY (sprint_id, day)
);

ALTER TABLE pieces ADD COLUMN sprint_id TEXT REFERENCES sprints(id) ON DELETE SET NULL;
`

// Agents (Claude Code on someone's Mac, scripts) working in a studio with a key of their own.
export const AGENT_KEYS_SCHEMA = `
CREATE TABLE agent_keys (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  handle TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER,
  revoked_at INTEGER
);
CREATE INDEX idx_agent_keys_studio ON agent_keys(studio_id);
`

// What each channel is about, so the team and the AI share its context.
export const CHANNEL_CONTEXT_SCHEMA = `
ALTER TABLE channels ADD COLUMN about TEXT NOT NULL DEFAULT '';
ALTER TABLE channels ADD COLUMN audience TEXT NOT NULL DEFAULT '';
ALTER TABLE channels ADD COLUMN language TEXT NOT NULL DEFAULT '';
ALTER TABLE channels ADD COLUMN voice TEXT NOT NULL DEFAULT '';
ALTER TABLE channels ADD COLUMN pillars TEXT NOT NULL DEFAULT '[]';
`
