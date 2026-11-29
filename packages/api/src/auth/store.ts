/* oxlint-disable typescript/no-unsafe-type-assertion -- Session/Credential mapped from db rows */
import type { DatabaseSync } from 'node:sqlite'

import { type UserRow, UserStore } from '@kovar/db'

import { hashSecret, humanCode, normalizeCode, randomToken } from './crypto.js'

export type Credential = {
  id: string
  publicKey: string
  counter: number
  transports: string[]
  name: string
  createdAt: number
  lastUsedAt: number | undefined
}

export type Session = {
  id: string
  userId: string
  tokenHash: string
  createdAt: number
  lastSeenAt: number
  authAt: number
  ip: string
  userAgent: string
}

const RECOVERY_CODES = 10
const TOUCH_MS = 60_000

export type SessionTiming = { idleMs: number; maxAgeMs: number }

export class AuthStore {
  readonly users: UserStore

  constructor(
    private readonly db: DatabaseSync,
    private readonly timing: SessionTiming,
    private readonly now: () => number = Date.now,
  ) {
    this.users = new UserStore(db, now)
  }

  async hasCredentials(): Promise<boolean> {
    for (const u of this.users.list()) {
      if (this.users.credentials(u.id).length > 0) return true
    }
    return false
  }

  async hasUsers(): Promise<boolean> {
    return this.users.count() > 0
  }

  // ── user management ──

  createUser(
    id: string,
    userHandle: string,
    name: string,
    opts: { email?: string; role?: UserRow['role'] } = {},
  ): UserRow {
    return this.users.create(id, userHandle, { name, email: opts.email, role: opts.role })
  }

  getUser(id: string): UserRow | undefined {
    return this.users.get(id)
  }

  listUsers(): UserRow[] {
    return this.users.list()
  }

  // ── passkeys ──

  async credentials(userId: string): Promise<Credential[]> {
    return this.users.credentials(userId).map(toCredential)
  }

  async allCredentials(): Promise<Array<Credential & { userId: string }>> {
    const all: Array<Credential & { userId: string }> = []
    for (const u of this.users.list()) {
      for (const c of this.users.credentials(u.id)) {
        all.push({ ...toCredential(c), userId: u.id })
      }
    }
    return all
  }

  async findCredentialById(credentialId: string): Promise<(Credential & { userId: string }) | undefined> {
    for (const u of this.users.list()) {
      const c = this.users.credentials(u.id).find((cr) => cr.id === credentialId)
      if (c) return { ...toCredential(c), userId: u.id }
    }
    return undefined
  }

  async addCredential(userId: string, c: Omit<Credential, 'createdAt' | 'lastUsedAt'>): Promise<Credential> {
    const row = this.users.addCredential({
      id: c.id,
      user_id: userId,
      public_key: c.publicKey,
      counter: c.counter,
      transports: JSON.stringify(c.transports),
      name: c.name,
    })
    return toCredential(row)
  }

  async useCredential(id: string, counter: number): Promise<void> {
    this.users.useCredential(id, counter)
  }

  async removeCredential(userId: string, id: string): Promise<void> {
    if (!this.users.removeCredential(userId, id)) {
      throw new Error('Cannot remove the last passkey')
    }
  }

  // ── sessions ──

  async createSession(
    userId: string,
    meta: { ip: string; userAgent: string },
  ): Promise<{ token: string; session: Session }> {
    const token = randomToken()
    const row = this.users.createSession(userId, hashSecret(token), meta)
    return { token, session: toSession(row) }
  }

  async findSession(token: string): Promise<Session | null> {
    const hash = hashSecret(token)
    const row = this.users.findSessionByHash(hash, this.timing)
    if (!row) return null
    if (this.now() - row.last_seen_at > TOUCH_MS) {
      this.users.touchSession(row.id)
    }
    return toSession(row)
  }

  async sessions(userId: string): Promise<Session[]> {
    return this.users.sessions(userId, this.timing).map(toSession)
  }

  async stepUp(sessionId: string): Promise<void> {
    this.users.stepUpSession(sessionId)
  }

  async revokeSession(id: string): Promise<void> {
    this.users.revokeSession(id)
  }

  async revokeSessions(userId: string, keep?: string): Promise<number> {
    return this.users.revokeSessions(userId, keep)
  }

  // ── recovery codes ──

  async newRecoveryCodes(userId: string): Promise<string[]> {
    const codes = Array.from({ length: RECOVERY_CODES }, humanCode)
    this.users.setRecoveryCodes(
      userId,
      codes.map((c) => hashSecret(normalizeCode(c))),
    )
    return codes
  }

  async recoveryCodesLeft(userId: string): Promise<number> {
    return this.users.recoveryCodesLeft(userId)
  }

  async consumeRecoveryCode(userId: string, code: string): Promise<boolean> {
    return this.users.consumeRecoveryCode(userId, hashSecret(normalizeCode(code)))
  }
}

function toCredential(row: {
  id: string
  public_key: string
  counter: number
  transports: string
  name: string
  created_at: number
  last_used_at: number | null
}): Credential {
  return {
    id: row.id,
    publicKey: row.public_key,
    counter: row.counter,
    transports: JSON.parse(row.transports) as string[],
    name: row.name,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at ?? undefined,
  }
}

function toSession(row: {
  id: string
  user_id: string
  token_hash: string
  created_at: number
  last_seen_at: number
  auth_at: number
  ip: string
  user_agent: string
}): Session {
  return {
    id: row.id,
    userId: row.user_id,
    tokenHash: row.token_hash,
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at,
    authAt: row.auth_at,
    ip: row.ip,
    userAgent: row.user_agent,
  }
}
