/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { jsonObject } from './json.js'

/**
 * App-wide settings, one JSON value per key (the `settings` table): the organization using kovar,
 * how it sends email.
 */
export class SettingsStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  get(key: string): Record<string, unknown> | undefined {
    const row = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
    return row ? jsonObject(row.value) : undefined
  }

  set(key: string, value: Record<string, unknown>, by: string): void {
    this.db
      .prepare(
        `INSERT INTO settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
      )
      .run(key, JSON.stringify(value), this.now(), by)
  }

  /** The organization's name, as its emails and invites say it ('' until an owner sets it). */
  orgName(): string {
    const v = this.get('org')?.name
    return typeof v === 'string' ? v : ''
  }

  setOrgName(name: string, by: string): void {
    this.set('org', { name }, by)
  }
}
