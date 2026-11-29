/**
 * The studio tables, as migration step 4 creates them. A studio is keyed by its workspace's name:
 * the workspace folder stays the AI's working directory, the studio's content lives here.
 * Author columns hold a user id or an agent id ("ai", "claude-code"), so they carry no foreign key.
 */
export const STUDIO_SCHEMA = `
CREATE TABLE studios (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE studio_members (
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  channels TEXT NOT NULL DEFAULT '[]',
  PRIMARY KEY (studio_id, user_id)
);

CREATE TABLE channels (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  dir TEXT NOT NULL DEFAULT 'ltr',
  counter TEXT,
  per_day_min INTEGER,
  per_day_max INTEGER,
  platforms TEXT NOT NULL DEFAULT '[]',
  next_number INTEGER NOT NULL DEFAULT 1,
  position INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE series (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'video',
  channel_id TEXT REFERENCES channels(id) ON DELETE SET NULL,
  pages TEXT NOT NULL DEFAULT '[]',
  fields TEXT NOT NULL DEFAULT '[]',
  next_seq INTEGER NOT NULL DEFAULT 1,
  position INTEGER NOT NULL DEFAULT 0,
  UNIQUE (studio_id, key)
);

CREATE TABLE stages (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  review INTEGER NOT NULL DEFAULT 0,
  back_to TEXT,
  numbers INTEGER NOT NULL DEFAULT 0,
  done_by TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL
);

CREATE TABLE pieces (
  id TEXT PRIMARY KEY,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  series_id TEXT NOT NULL REFERENCES series(id),
  seq INTEGER NOT NULL,
  title TEXT NOT NULL,
  channel_id TEXT REFERENCES channels(id) ON DELETE SET NULL,
  stage_id TEXT NOT NULL REFERENCES stages(id),
  number INTEGER,
  decision TEXT,
  decided_at INTEGER,
  post_at TEXT,
  fields TEXT NOT NULL DEFAULT '{}',
  dropped_at INTEGER,
  dropped_reason TEXT,
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (series_id, seq)
);
CREATE INDEX idx_pieces_studio ON pieces(studio_id, stage_id);

CREATE TABLE piece_pages (
  id TEXT PRIMARY KEY,
  piece_id TEXT NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  updated_by TEXT,
  updated_at INTEGER NOT NULL,
  UNIQUE (piece_id, name)
);

CREATE TABLE piece_events (
  id TEXT PRIMARY KEY,
  piece_id TEXT NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  user_id TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  video_at REAL,
  data TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_events_piece ON piece_events(piece_id, created_at);

CREATE TABLE posts (
  id TEXT PRIMARY KEY,
  piece_id TEXT NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  url TEXT,
  state TEXT NOT NULL DEFAULT 'todo',
  posted_at INTEGER,
  posted_by TEXT,
  note TEXT,
  UNIQUE (piece_id, platform)
);

CREATE TABLE post_numbers (
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  hours INTEGER NOT NULL,
  views INTEGER,
  follows INTEGER,
  likes INTEGER,
  source TEXT NOT NULL,
  read_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, hours)
);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  studio_id TEXT NOT NULL REFERENCES studios(id) ON DELETE CASCADE,
  piece_id TEXT REFERENCES pieces(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  by TEXT,
  created_at INTEGER NOT NULL,
  done_at INTEGER
);
CREATE INDEX idx_notifications_user ON notifications(user_id, done_at, created_at);
`
