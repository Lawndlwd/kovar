import type { DatabaseSync } from 'node:sqlite'

import { AGENT_CONNECTIONS_SCHEMA } from './agent-connections-schema.js'
import { CHAT_SESSIONS_SCHEMA } from './chat-sessions.js'
import { MAIL_SCHEMA } from './mail-schema.js'
import { OUTREACH_SCHEMA } from './outreach-schema.js'
import { SCHEMA } from './schema.js'
import { AGENT_KEYS_SCHEMA, CHANNEL_CONTEXT_SCHEMA, STUDIO_FILES_SCHEMA } from './studio-files-schema.js'
import { STUDIO_SCHEMA } from './studio-schema.js'

/** One step of the schema's history. Never edit a released step: append a new one. */
type Migration = (db: DatabaseSync) => void

function hasColumn(db: DatabaseSync, table: string, column: string): boolean {
  const cols: unknown[] = db.prepare(`PRAGMA table_info('${table}')`).all()
  return cols.some((c) => typeof c === 'object' && c !== null && 'name' in c && c.name === column)
}

/**
 * The schema's history, in order: `PRAGMA user_version` is how many have run. The first one is
 * idempotent so databases created before versioning (user_version 0) catch up without loss.
 */
export const MIGRATIONS: Migration[] = [
  (db) => {
    db.exec(SCHEMA)
    if (!hasColumn(db, 'users', 'avatar')) db.exec('ALTER TABLE users ADD COLUMN avatar TEXT')
  },
  // Files sent in messages: stored outside the workspaces, readable by the channel's members only.
  (db) => {
    db.exec(`
      CREATE TABLE attachments (
        id TEXT PRIMARY KEY,
        channel_id TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        mime TEXT NOT NULL,
        kind TEXT NOT NULL,
        size INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX idx_attachments_channel ON attachments(channel_id);
    `)
  },
  // Team messaging is gone: its tables go with it, children first. The message files they listed
  // (the `uploads` folder next to the database) are deleted by hand, see README "Upgrading".
  (db) => {
    db.exec(`
      DROP TABLE IF EXISTS attachments;
      DROP TABLE IF EXISTS message_reactions;
      DROP TABLE IF EXISTS messages;
      DROP TABLE IF EXISTS channel_members;
      DROP TABLE IF EXISTS channels;
    `)
  },
  // Studios: a workspace that makes content. Its channels, series, pipeline, pieces and what
  // happens to them live here, not in files.
  (db) => {
    db.exec(STUDIO_SCHEMA)
  },
  // A studio's Library (files in S3) and its sprints.
  (db) => {
    db.exec(STUDIO_FILES_SCHEMA)
  },
  // Agent keys: Claude Code and other agents working in a studio as themselves.
  (db) => {
    db.exec(AGENT_KEYS_SCHEMA)
  },
  // Channel context: what each channel is about, for whom, in what language and voice.
  (db) => {
    db.exec(CHANNEL_CONTEXT_SCHEMA)
  },
  // Mail: SMTP settings, email templates, and invites kept until they're accepted.
  (db) => {
    db.exec(MAIL_SCHEMA)
  },
  // An invite can limit who joins to some of the studio's channels (JSON array of ids; [] = all).
  (db) => {
    db.exec("ALTER TABLE invites ADD COLUMN channels TEXT NOT NULL DEFAULT '[]'")
  },
  // Boards are gone (studios replaced them): their cards' votes and comments go with them.
  (db) => {
    db.exec(`
      DROP INDEX IF EXISTS idx_comments_card;
      DROP TABLE IF EXISTS comments;
      DROP TABLE IF EXISTS votes;
    `)
  },
  // Per-section permissions from before studios: roles in a studio replaced them (its indexes go too).
  (db) => {
    db.exec('DROP TABLE IF EXISTS permissions')
  },
  // Who each AI chat session belongs to: each person's conversations are their own.
  (db) => {
    db.exec(CHAT_SESSIONS_SCHEMA)
  },
  // Emails to people outside the studio: its contacts, its templates and what was sent.
  (db) => {
    db.exec(OUTREACH_SCHEMA)
  },
  // Agents a member signs in with a code (`kovar login`): their connections, codes and audit.
  (db) => {
    db.exec(AGENT_CONNECTIONS_SCHEMA)
  },
]

function userVersion(db: DatabaseSync): number {
  const row: unknown = db.prepare('PRAGMA user_version').get()
  const v = typeof row === 'object' && row !== null && 'user_version' in row ? row.user_version : 0
  return typeof v === 'number' ? v : 0
}

/**
 * Runs the steps this database hasn't run yet, each in its own transaction with its version bump,
 * so a crash mid-way leaves it at the last complete step. A database newer than this code is
 * refused: running old code on it could lose data.
 */
export function migrate(db: DatabaseSync, migrations: Migration[] = MIGRATIONS): number {
  const current = userVersion(db)
  if (current > migrations.length)
    throw new Error(`Database schema v${current} is newer than this kovar (v${migrations.length}): upgrade kovar`)
  for (let v = current; v < migrations.length; v++) {
    const step = migrations[v]
    if (!step) continue
    db.exec('BEGIN IMMEDIATE')
    try {
      step(db)
      db.exec(`PRAGMA user_version = ${v + 1}`)
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
  }
  return migrations.length
}
