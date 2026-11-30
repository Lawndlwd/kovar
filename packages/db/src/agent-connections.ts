/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import { createHash, randomBytes, randomInt } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

import { studioError } from './errors.js'
import { newId } from './json.js'

/**
 * What a signed-in agent may do, chosen by the member who approves it; never more than the
 * member's own role allows. `agent`: read, write and comment, like kovar's own AI (no approving,
 * posting or settings). `member`: all the member may do. `read`: read only.
 */
export type AgentAccess = 'agent' | 'member' | 'read'

const AGENT_ACCESS: readonly AgentAccess[] = ['agent', 'member', 'read']

/** An agent a member signed in (`kovar login`), acting as them. Its token is never stored. */
export type AgentConnection = {
  id: string
  userId: string
  /** Where it runs: "Claude Code · MacBook". */
  name: string
  /** The one studio it reaches; null: every studio its member is in. */
  studioId: string | null
  access: AgentAccess
  /** Also the AI's memory and jobs (kovar owners and admins only). */
  ai: boolean
  createdAt: number
  expiresAt: number
  lastUsedAt: number | null
}

/** A write an agent made, for the audit. */
export type AgentActivity = {
  id: number
  connectionId: string
  studioId: string | null
  method: string
  path: string
  status: number
  createdAt: number
}

/** A sign-in waiting for its member, as the approval page shows it. */
export type DeviceRequest = {
  userCode: string
  /** What the agent says it is (not proof). */
  client: string
  ip: string
  createdAt: number
  expiresAt: number
}

/** What polling with a device code finds. */
export type DevicePoll =
  | { state: 'pending' | 'slow_down' | 'denied' | 'expired' }
  | { state: 'approved'; token: string; connection: AgentConnection }

/** The member's choices when approving. */
export type AgentGrant = {
  userId: string
  name: string
  studioId: string | null
  access: AgentAccess
  ai: boolean
  /** How long the token works, in days. */
  days: number
}

type ConnectionRow = {
  id: string
  user_id: string
  name: string
  studio_id: string | null
  access: string
  ai: number
  created_at: number
  expires_at: number
  last_used_at: number | null
}

type DeviceRow = {
  id: string
  user_code: string
  client: string
  ip: string
  created_at: number
  expires_at: number
  polled_at: number | null
  status: string
  connection_id: string | null
}

type ActivityRow = {
  id: number
  connection_id: string
  studio_id: string | null
  method: string
  path: string
  status: number
  created_at: number
}

const toConnection = (r: ConnectionRow): AgentConnection => ({
  id: r.id,
  userId: r.user_id,
  name: r.name,
  studioId: r.studio_id,
  access: AGENT_ACCESS.find((a) => a === r.access) ?? 'read',
  ai: r.ai === 1,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  lastUsedAt: r.last_used_at,
})

const toActivity = (r: ActivityRow): AgentActivity => ({
  id: r.id,
  connectionId: r.connection_id,
  studioId: r.studio_id,
  method: r.method,
  path: r.path,
  status: r.status,
  createdAt: r.created_at,
})

const hash = (secret: string) => createHash('sha256').update(secret).digest('hex')

/** Tokens start with this, so a leaked one is easy to recognize (and to search for). */
export const CONNECTION_TOKEN_PREFIX = 'kva_'
const DEVICE_CODE_PREFIX = 'kvd_'

/** A code waits this long for its member (RFC 8628 suggests minutes, not hours). */
const DEVICE_CODE_MS = 10 * 60_000
/** How often an agent may ask whether it was approved, in seconds. */
export const DEVICE_POLL_SECONDS = 5
const DAY = 86_400_000

/** No vowels (no words), no look-alikes (0/O, 1/I): read off a terminal and typed or compared by eye. */
const CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'

const userCode = () =>
  Array.from({ length: 8 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)] ?? 'B')
    .join('')
    .replace(/^(.{4})/, '$1-')

/** A code as typed ("bcdf ghjk", "BCDF-GHJK") in the stored form ("BCDF-GHJK"); undefined if it can't be one. */
export function normalizeUserCode(input: string): string | undefined {
  const letters = input.toUpperCase().replaceAll(/[^A-Z]/g, '')
  if (!new RegExp(`^[${CODE_LETTERS}]{8}$`).test(letters)) return undefined
  return `${letters.slice(0, 4)}-${letters.slice(4)}`
}

/** Members' agents: their sign-in with a code, their tokens, and what they did. */
export class AgentConnectionStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  /** A new sign-in: the device code stays with the agent, the user code is shown to the member. */
  startDevice(client: string, ip: string): { deviceCode: string; userCode: string; expiresAt: number } {
    this.clean()
    const deviceCode = `${DEVICE_CODE_PREFIX}${randomBytes(32).toString('base64url')}`
    const expiresAt = this.now() + DEVICE_CODE_MS
    // A clash between live codes is unlikely (20^8); the unique index makes it an error, so retry.
    for (let tries = 0; ; tries++) {
      const code = userCode()
      try {
        this.db
          .prepare(
            'INSERT INTO agent_device_codes (id, device_hash, user_code, client, ip, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          )
          .run(newId(), hash(deviceCode), code, client.trim().slice(0, 60) || 'Agent', ip, this.now(), expiresAt)
        return { deviceCode, userCode: code, expiresAt }
      } catch (err) {
        if (tries >= 3) throw err
      }
    }
  }

  /** The sign-in behind a code the member typed or opened, while it waits. */
  device(code: string): DeviceRequest | undefined {
    const r = this.pendingRow(code)
    return r
      ? { userCode: r.user_code, client: r.client, ip: r.ip, createdAt: r.created_at, expiresAt: r.expires_at }
      : undefined
  }

  private pendingRow(code: string): DeviceRow | undefined {
    const normal = normalizeUserCode(code)
    if (!normal) return undefined
    return this.db
      .prepare("SELECT * FROM agent_device_codes WHERE user_code = ? AND status = 'pending' AND expires_at > ?")
      .get(normal, this.now()) as DeviceRow | undefined
  }

  /** The member says yes: the connection exists from now, its token goes to the agent on its next poll. */
  approve(code: string, grant: AgentGrant): AgentConnection {
    const r = this.pendingRow(code)
    if (!r) throw studioError(404, 'This code has expired or was already used')
    const name = grant.name.trim().slice(0, 60)
    if (!name) throw studioError(400, 'Give the agent a name')
    if (!(grant.days > 0 && grant.days <= 365)) throw studioError(400, 'A sign-in lasts 1 to 365 days')
    const id = newId()
    this.db
      .prepare(
        'INSERT INTO agent_connections (id, user_id, name, studio_id, access, ai, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        id,
        grant.userId,
        name,
        grant.studioId,
        grant.access,
        grant.ai ? 1 : 0,
        this.now(),
        this.now() + grant.days * DAY,
      )
    this.db.prepare("UPDATE agent_device_codes SET status = 'approved', connection_id = ? WHERE id = ?").run(id, r.id)
    const made = this.get(id)
    if (!made) throw new Error('connection not saved')
    return made
  }

  /** The member says no: the agent learns it on its next poll. */
  deny(code: string): boolean {
    const r = this.pendingRow(code)
    if (!r) return false
    this.db.prepare("UPDATE agent_device_codes SET status = 'denied' WHERE id = ?").run(r.id)
    return true
  }

  /**
   * The agent asks how its sign-in went. Approved: its token, made now and handed over once (the
   * code is used up). Asking faster than every DEVICE_POLL_SECONDS: slow down.
   */
  poll(deviceCode: string): DevicePoll {
    if (!deviceCode.startsWith(DEVICE_CODE_PREFIX)) return { state: 'expired' }
    const r = this.db.prepare('SELECT * FROM agent_device_codes WHERE device_hash = ?').get(hash(deviceCode)) as
      | DeviceRow
      | undefined
    if (!r || r.expires_at <= this.now()) return { state: 'expired' }
    if (r.status === 'denied') {
      this.db.prepare('DELETE FROM agent_device_codes WHERE id = ?').run(r.id)
      return { state: 'denied' }
    }
    if (r.status === 'approved' && r.connection_id) {
      const token = `${CONNECTION_TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`
      this.db.prepare('UPDATE agent_connections SET token_hash = ? WHERE id = ?').run(hash(token), r.connection_id)
      this.db.prepare('DELETE FROM agent_device_codes WHERE id = ?').run(r.id)
      const connection = this.get(r.connection_id)
      return connection ? { state: 'approved', token, connection } : { state: 'expired' }
    }
    const tooSoon = r.polled_at !== null && this.now() - r.polled_at < (DEVICE_POLL_SECONDS - 1) * 1000
    this.db.prepare('UPDATE agent_device_codes SET polled_at = ? WHERE id = ?').run(this.now(), r.id)
    return { state: tooSoon ? 'slow_down' : 'pending' }
  }

  /** The live connection behind a token (noting it was used), or undefined: unknown, revoked or expired. */
  verify(token: string): AgentConnection | undefined {
    if (!token.startsWith(CONNECTION_TOKEN_PREFIX)) return undefined
    const r = this.db
      .prepare('SELECT * FROM agent_connections WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > ?')
      .get(hash(token), this.now()) as ConnectionRow | undefined
    if (!r) return undefined
    this.db.prepare('UPDATE agent_connections SET last_used_at = ? WHERE id = ?').run(this.now(), r.id)
    return toConnection({ ...r, last_used_at: this.now() })
  }

  /** A live connection (signed in, not revoked, not expired). */
  get(id: string): AgentConnection | undefined {
    const r = this.db
      .prepare('SELECT * FROM agent_connections WHERE id = ? AND revoked_at IS NULL AND expires_at > ?')
      .get(id, this.now()) as ConnectionRow | undefined
    return r ? toConnection(r) : undefined
  }

  /** Every live connection whose agent collected its token, newest first. */
  live(): AgentConnection[] {
    return (
      this.db
        .prepare(
          'SELECT * FROM agent_connections WHERE revoked_at IS NULL AND expires_at > ? AND token_hash IS NOT NULL ORDER BY created_at DESC',
        )
        .all(this.now()) as ConnectionRow[]
    ).map(toConnection)
  }

  /** A member's live connections, newest first. */
  forUser(userId: string): AgentConnection[] {
    return this.live().filter((c) => c.userId === userId)
  }

  /** Ends a connection: its token stops working at once. */
  revoke(id: string, by: string): boolean {
    return (
      Number(
        this.db
          .prepare('UPDATE agent_connections SET revoked_at = ?, revoked_by = ? WHERE id = ? AND revoked_at IS NULL')
          .run(this.now(), by, id).changes,
      ) > 0
    )
  }

  /** Notes a write a connection made (or tried). */
  record(connectionId: string, studioId: string | null, method: string, path: string, status: number): void {
    this.db
      .prepare(
        'INSERT INTO agent_activity (connection_id, studio_id, method, path, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(connectionId, studioId, method, path.slice(0, 300), status, this.now())
  }

  /** What a connection did, newest first. */
  activity(connectionId: string, limit = 20): AgentActivity[] {
    return (
      this.db
        .prepare('SELECT * FROM agent_activity WHERE connection_id = ? ORDER BY created_at DESC, id DESC LIMIT ?')
        .all(connectionId, limit) as ActivityRow[]
    ).map(toActivity)
  }

  /** What agents did in a studio, newest first. */
  studioActivity(studioId: string, limit = 50): AgentActivity[] {
    return (
      this.db
        .prepare('SELECT * FROM agent_activity WHERE studio_id = ? ORDER BY created_at DESC, id DESC LIMIT ?')
        .all(studioId, limit) as ActivityRow[]
    ).map(toActivity)
  }

  /** Forgets codes past their time, and connections approved but never collected. */
  private clean(): void {
    const now = this.now()
    this.db.prepare('DELETE FROM agent_device_codes WHERE expires_at <= ?').run(now)
    this.db
      .prepare('DELETE FROM agent_connections WHERE token_hash IS NULL AND created_at <= ?')
      .run(now - DEVICE_CODE_MS)
  }
}
