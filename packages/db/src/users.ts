/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { inTransaction } from './database.js'
import type { CredentialRow, Role, SessionRow, UserRow } from './schema.js'

export type UserInput = {
  name: string
  email?: string
  avatar?: string
  role?: Role
}

export type UserPatch = Partial<UserInput>

export class UserStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  create(id: string, userHandle: string, input: UserInput): UserRow {
    const now = this.now()
    const role = input.role ?? 'member'
    this.db
      .prepare(
        `INSERT INTO users (id, user_handle, name, email, avatar, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, userHandle, input.name, input.email ?? null, input.avatar ?? null, role, now, now)
    return {
      id,
      user_handle: userHandle,
      name: input.name,
      email: input.email ?? null,
      avatar: input.avatar ?? null,
      role,
      created_at: now,
      updated_at: now,
    }
  }

  get(id: string): UserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined
  }

  getByHandle(userHandle: string): UserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE user_handle = ?').get(userHandle) as UserRow | undefined
  }

  getByEmail(email: string): UserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined
  }

  list(): UserRow[] {
    return this.db.prepare('SELECT * FROM users ORDER BY created_at').all() as UserRow[]
  }

  update(id: string, patch: UserPatch): UserRow | undefined {
    const user = this.get(id)
    if (!user) return undefined
    const now = this.now()
    const name = patch.name ?? user.name
    const email = patch.email ?? user.email
    const avatar = patch.avatar ?? user.avatar
    const role = patch.role ?? user.role
    this.db
      .prepare('UPDATE users SET name = ?, email = ?, avatar = ?, role = ?, updated_at = ? WHERE id = ?')
      .run(name, email ?? null, avatar ?? null, role, now, id)
    return { ...user, name, email: email ?? null, avatar: avatar ?? null, role, updated_at: now }
  }

  delete(id: string): boolean {
    const r = this.db.prepare('DELETE FROM users WHERE id = ?').run(id)
    return r.changes > 0
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }
    return row.c
  }

  // ── credentials ──

  addCredential(c: Omit<CredentialRow, 'created_at' | 'last_used_at'>): CredentialRow {
    const now = this.now()
    this.db
      .prepare(
        `INSERT INTO credentials (id, user_id, public_key, counter, transports, name, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(c.id, c.user_id, c.public_key, c.counter, c.transports, c.name, now)
    return { ...c, created_at: now, last_used_at: null }
  }

  credentials(userId: string): CredentialRow[] {
    return this.db.prepare('SELECT * FROM credentials WHERE user_id = ?').all(userId) as CredentialRow[]
  }

  credential(id: string): CredentialRow | undefined {
    return this.db.prepare('SELECT * FROM credentials WHERE id = ?').get(id) as CredentialRow | undefined
  }

  useCredential(id: string, counter: number): void {
    this.db.prepare('UPDATE credentials SET counter = ?, last_used_at = ? WHERE id = ?').run(counter, this.now(), id)
  }

  removeCredential(userId: string, id: string): boolean {
    const count = (
      this.db.prepare('SELECT COUNT(*) as c FROM credentials WHERE user_id = ?').get(userId) as { c: number }
    ).c
    if (count <= 1) return false
    const r = this.db.prepare('DELETE FROM credentials WHERE id = ? AND user_id = ?').run(id, userId)
    return r.changes > 0
  }

  // ── sessions ──

  createSession(userId: string, tokenHash: string, meta: { ip: string; userAgent: string }): SessionRow {
    const now = this.now()
    const id = crypto.randomUUID().replaceAll('-', '').slice(0, 18)
    const row: SessionRow = {
      id,
      user_id: userId,
      token_hash: tokenHash,
      created_at: now,
      last_seen_at: now,
      auth_at: now,
      ip: meta.ip,
      user_agent: meta.userAgent.slice(0, 300),
    }
    this.db
      .prepare(
        `INSERT INTO sessions (id, user_id, token_hash, created_at, last_seen_at, auth_at, ip, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(row.id, row.user_id, row.token_hash, row.created_at, row.last_seen_at, row.auth_at, row.ip, row.user_agent)
    return row
  }

  findSessionByHash(tokenHash: string, timing: { idleMs: number; maxAgeMs: number }): SessionRow | undefined {
    const now = this.now()
    return this.db
      .prepare(
        `SELECT * FROM sessions WHERE token_hash = ?
         AND ? - last_seen_at < ? AND ? - created_at < ?`,
      )
      .get(tokenHash, now, timing.idleMs, now, timing.maxAgeMs) as SessionRow | undefined
  }

  touchSession(id: string): void {
    this.db.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?').run(this.now(), id)
  }

  stepUpSession(id: string): void {
    this.db.prepare('UPDATE sessions SET auth_at = ? WHERE id = ?').run(this.now(), id)
  }

  sessions(userId: string, timing: { idleMs: number; maxAgeMs: number }): SessionRow[] {
    const now = this.now()
    return this.db
      .prepare(
        `SELECT * FROM sessions WHERE user_id = ?
         AND ? - last_seen_at < ? AND ? - created_at < ?`,
      )
      .all(userId, now, timing.idleMs, now, timing.maxAgeMs) as SessionRow[]
  }

  /** When someone was last here: their latest session or passkey use, or null if never. */
  lastSeen(userId: string): number | null {
    const row = this.db
      .prepare(
        `SELECT MAX(t) AS t FROM (
           SELECT MAX(last_seen_at) AS t FROM sessions WHERE user_id = ?
           UNION ALL SELECT MAX(last_used_at) FROM credentials WHERE user_id = ?
         )`,
      )
      .get(userId, userId) as { t: number | null } | undefined
    return row?.t ?? null
  }

  revokeSession(id: string): void {
    this.db.prepare('DELETE FROM sessions WHERE id = ?').run(id)
  }

  revokeSessions(userId: string, keep?: string): number {
    if (keep) {
      const r = this.db.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').run(userId, keep)
      return Number(r.changes)
    }
    const r = this.db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId)
    return Number(r.changes)
  }

  cleanExpiredSessions(timing: { idleMs: number; maxAgeMs: number }): number {
    const now = this.now()
    const r = this.db
      .prepare('DELETE FROM sessions WHERE ? - last_seen_at >= ? OR ? - created_at >= ?')
      .run(now, timing.idleMs, now, timing.maxAgeMs)
    return Number(r.changes)
  }

  // ── recovery codes ──

  setRecoveryCodes(userId: string, hashes: string[]): void {
    inTransaction(this.db, () => {
      this.db.prepare('DELETE FROM recovery_codes WHERE user_id = ?').run(userId)
      const insert = this.db.prepare('INSERT INTO recovery_codes (user_id, hash) VALUES (?, ?)')
      for (const h of hashes) insert.run(userId, h)
    })
  }

  recoveryCodesLeft(userId: string): number {
    const row = this.db.prepare('SELECT COUNT(*) as c FROM recovery_codes WHERE user_id = ?').get(userId) as {
      c: number
    }
    return row.c
  }

  consumeRecoveryCode(userId: string, hash: string): boolean {
    const row = this.db.prepare('SELECT id FROM recovery_codes WHERE user_id = ? AND hash = ?').get(userId, hash) as
      | { id: number }
      | undefined
    if (!row) return false
    this.db.prepare('DELETE FROM recovery_codes WHERE id = ?').run(row.id)
    return true
  }
}
