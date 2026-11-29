import { DatabaseSync } from 'node:sqlite'

import { migrate } from './migrations.js'

export function openDatabase(path: string): DatabaseSync {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA foreign_keys = ON')
  // Wait for a concurrent writer instead of failing at once with SQLITE_BUSY.
  db.exec('PRAGMA busy_timeout = 5000')
  migrate(db)
  return db
}

/** Runs `fn` atomically. IMMEDIATE takes the write lock up front, so two writers never deadlock. */
export function inTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}
