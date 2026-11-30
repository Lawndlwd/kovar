import { DatabaseSync } from 'node:sqlite'

import { describe, expect, it } from 'vitest'

import { openDatabase } from './database.js'
import { migrate, MIGRATIONS } from './migrations.js'

const version = (db: DatabaseSync): unknown => db.prepare('PRAGMA user_version').get()

const tables = (db: DatabaseSync): unknown[] =>
  db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((r) => r.name)

const KEPT = [
  'agent_activity',
  'agent_connections',
  'agent_device_codes',
  'agent_keys',
  'channels',
  'chat_sessions',
  'contacts',
  'credentials',
  'email_sends',
  'email_templates',
  'invites',
  'mail_templates',
  'notifications',
  'piece_events',
  'piece_pages',
  'pieces',
  'post_numbers',
  'posts',
  'recovery_codes',
  'series',
  'sessions',
  'settings',
  'sprint_counts',
  'sprints',
  'stages',
  'studio_files',
  'studio_folders',
  'studio_members',
  'studios',
  'users',
]

describe('migrate', () => {
  it('brings a new database to the latest version, and is a no-op the second time', () => {
    const db = openDatabase(':memory:')
    expect(version(db)).toEqual({ user_version: MIGRATIONS.length })
    expect(migrate(db)).toBe(MIGRATIONS.length)
    expect(version(db)).toEqual({ user_version: MIGRATIONS.length })
  })

  it('catches up a database made before versioning, keeping its rows', () => {
    const db = new DatabaseSync(':memory:')
    db.exec(`CREATE TABLE users (
      id TEXT PRIMARY KEY, user_handle TEXT UNIQUE NOT NULL, name TEXT NOT NULL, email TEXT,
      role TEXT NOT NULL DEFAULT 'member', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`)
    db.exec(`INSERT INTO users VALUES ('u1', 'h1', 'Alice', NULL, 'owner', 1, 1)`)
    migrate(db)
    expect(db.prepare('SELECT name, avatar FROM users').get()).toEqual({ name: 'Alice', avatar: null })
  })

  it('drops the team-messaging tables, keeping users', () => {
    const db = new DatabaseSync(':memory:')
    db.exec('PRAGMA foreign_keys = ON')
    // A database from before the removal: messaging tables with rows in them (steps 1 and 2).
    migrate(db, MIGRATIONS.slice(0, 2))
    db.exec(`
      INSERT INTO users VALUES ('u1', 'h1', 'Alice', NULL, NULL, 'owner', 1, 1);
      INSERT INTO channels VALUES ('ch1', 'general', NULL, 'u1', 0, 1);
      INSERT INTO channel_members VALUES ('ch1', 'u1', 1, 0);
      INSERT INTO messages VALUES ('m1', 'ch1', 'u1', 'hello', 1, NULL);
      INSERT INTO message_reactions VALUES ('m1', 'u1', '👍', 1);
      INSERT INTO attachments VALUES ('a1', 'ch1', 'u1', 'x.png', 'image/png', 'image', 3, 1);
    `)
    migrate(db)
    expect(version(db)).toEqual({ user_version: MIGRATIONS.length })
    expect(tables(db)).toEqual(KEPT)
    expect(db.prepare('SELECT name FROM users').all()).toEqual([{ name: 'Alice' }])
  })

  it('drops the board tables, with the votes and comments in them', () => {
    const db = new DatabaseSync(':memory:')
    db.exec('PRAGMA foreign_keys = ON')
    // A database from before boards were removed (every step up to the invites' channels).
    migrate(db, MIGRATIONS.slice(0, 9))
    db.exec(`
      INSERT INTO users VALUES ('u1', 'h1', 'Alice', NULL, NULL, 'owner', 1, 1);
      INSERT INTO comments VALUES ('c1', 'Sprint', 'a.md', 'u1', NULL, 'ok', 1, NULL);
      INSERT INTO votes VALUES ('Sprint', 'a.md', 'u1', 1, 1);
    `)
    migrate(db)
    expect(tables(db)).toEqual(KEPT)
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'idx_comments_card'").get()).toBeUndefined()
    expect(db.prepare('SELECT name FROM users').all()).toEqual([{ name: 'Alice' }])
  })

  it('drops the old permissions table with its indexes', () => {
    const db = new DatabaseSync(':memory:')
    db.exec('PRAGMA foreign_keys = ON')
    migrate(db, MIGRATIONS.slice(0, 10))
    db.exec(`
      INSERT INTO users VALUES ('u1', 'h1', 'Alice', NULL, NULL, 'owner', 1, 1);
      INSERT INTO permissions (user_id, section, can_read, can_write) VALUES ('u1', 'boards', 1, 1);
    `)
    migrate(db)
    expect(tables(db)).toEqual(KEPT)
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'idx_permissions%'").all()).toEqual([])
    expect(db.prepare('SELECT name FROM users').all()).toEqual([{ name: 'Alice' }])
  })

  it('leaves a new database without the team-messaging, board or permissions tables', () => {
    expect(tables(openDatabase(':memory:'))).toEqual(KEPT)
  })

  it('stops at the last complete step when one fails', () => {
    const db = new DatabaseSync(':memory:')
    const steps = [
      (d: DatabaseSync) => d.exec('CREATE TABLE a (x INTEGER)'),
      (d: DatabaseSync) => {
        d.exec('CREATE TABLE b (x INTEGER)')
        throw new Error('boom')
      },
    ]
    expect(() => migrate(db, steps)).toThrow('boom')
    expect(version(db)).toEqual({ user_version: 1 })
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'b'").get()).toBeUndefined()
  })

  it('refuses a database newer than the code', () => {
    const db = new DatabaseSync(':memory:')
    db.exec(`PRAGMA user_version = ${MIGRATIONS.length + 1}`)
    expect(() => migrate(db)).toThrow('newer than this kovar')
  })
})
