/**
 * Agents signed in by a member (`kovar login`): the codes they wait on while the member approves
 * them in the web app, the connections that come of it (one token each, stored as a hash), and
 * what each connection did (every write, for the audit).
 */
export const AGENT_CONNECTIONS_SCHEMA = `
CREATE TABLE agent_connections (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  studio_id TEXT REFERENCES studios(id) ON DELETE CASCADE,
  access TEXT NOT NULL,
  ai INTEGER NOT NULL DEFAULT 0,
  token_hash TEXT UNIQUE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  last_used_at INTEGER,
  revoked_at INTEGER,
  revoked_by TEXT
);
CREATE INDEX idx_agent_connections_user ON agent_connections(user_id);

CREATE TABLE agent_device_codes (
  id TEXT PRIMARY KEY,
  device_hash TEXT NOT NULL UNIQUE,
  user_code TEXT NOT NULL UNIQUE,
  client TEXT NOT NULL,
  ip TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  polled_at INTEGER,
  status TEXT NOT NULL DEFAULT 'pending',
  connection_id TEXT REFERENCES agent_connections(id) ON DELETE CASCADE
);

CREATE TABLE agent_activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  connection_id TEXT NOT NULL REFERENCES agent_connections(id) ON DELETE CASCADE,
  studio_id TEXT,
  method TEXT NOT NULL,
  path TEXT NOT NULL,
  status INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_agent_activity_connection ON agent_activity(connection_id, created_at);
CREATE INDEX idx_agent_activity_studio ON agent_activity(studio_id, created_at);
`
