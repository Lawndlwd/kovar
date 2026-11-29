/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import { createHash } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

import { jsonArray, newId, strings } from './json.js'
import type { StudioRole } from './studio-types.js'

/**
 * An invite waiting to be accepted: who it's for (an email, optional), their kovar role and, for a
 * member, the studio (workspace) they join and their role there. Its code is stored hashed: the link
 * is the only copy, so sending it again means a new code.
 */
export type Invite = {
  id: string
  email: string | null
  name: string | null
  note: string | null
  role: 'admin' | 'member'
  workspace: string | null
  studioRole: StudioRole | null
  /** The studio channels they'll see; empty: every channel. */
  channels: string[]
  createdBy: string
  createdAt: number
  expiresAt: number
  sentAt: number | null
}

export type InviteInput = Pick<Invite, 'email' | 'name' | 'note' | 'role' | 'workspace' | 'studioRole'> &
  Partial<Pick<Invite, 'channels'>>

type InviteRow = {
  id: string
  email: string | null
  name: string | null
  note: string | null
  role: string
  workspace: string | null
  studio_role: string | null
  channels: string
  created_by: string
  created_at: number
  expires_at: number
  sent_at: number | null
}

const STUDIO_ROLES: readonly StudioRole[] = ['owner', 'producer', 'reviewer', 'viewer']

const toInvite = (r: InviteRow): Invite => ({
  id: r.id,
  email: r.email,
  name: r.name,
  note: r.note,
  role: r.role === 'admin' ? 'admin' : 'member',
  workspace: r.workspace,
  studioRole: STUDIO_ROLES.find((x) => x === r.studio_role) ?? null,
  channels: strings(jsonArray(r.channels)),
  createdBy: r.created_by,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  sentAt: r.sent_at,
})

const hash = (code: string) => createHash('sha256').update(code).digest('hex')

export class InviteStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  /** A new invite behind `code` (already normalized), valid until `expiresAt`. */
  create(code: string, input: InviteInput, by: string, expiresAt: number): Invite {
    const id = newId()
    this.db
      .prepare(
        `INSERT INTO invites (id, code_hash, email, name, note, role, workspace, studio_role, channels, created_by, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        hash(code),
        input.email,
        input.name,
        input.note,
        input.role,
        input.workspace,
        input.studioRole,
        JSON.stringify(input.channels ?? []),
        by,
        this.now(),
        expiresAt,
      )
    const made = this.get(id)
    if (!made) throw new Error('invite not saved')
    return made
  }

  get(id: string): Invite | undefined {
    const row = this.db.prepare('SELECT * FROM invites WHERE id = ?').get(id) as InviteRow | undefined
    return row ? toInvite(row) : undefined
  }

  /** The live invite behind `code` (normalized), or undefined when unknown or expired. */
  byCode(code: string): Invite | undefined {
    const row = this.db
      .prepare('SELECT * FROM invites WHERE code_hash = ? AND expires_at > ?')
      .get(hash(code), this.now()) as InviteRow | undefined
    return row ? toInvite(row) : undefined
  }

  /** Uses the invite up: it works once. */
  consume(code: string): Invite | undefined {
    const inv = this.byCode(code)
    if (inv) this.revoke(inv.id)
    return inv
  }

  /** Invites still waiting, newest first. */
  list(): Invite[] {
    return (
      this.db
        .prepare('SELECT * FROM invites WHERE expires_at > ? ORDER BY created_at DESC')
        .all(this.now()) as InviteRow[]
    ).map(toInvite)
  }

  /** A new code (and expiry) for an invite being sent again: the old link stops working. */
  renew(id: string, code: string, expiresAt: number): Invite | undefined {
    this.db.prepare('UPDATE invites SET code_hash = ?, expires_at = ? WHERE id = ?').run(hash(code), expiresAt, id)
    return this.get(id)
  }

  markSent(id: string): void {
    this.db.prepare('UPDATE invites SET sent_at = ? WHERE id = ?').run(this.now(), id)
  }

  revoke(id: string): void {
    this.db.prepare('DELETE FROM invites WHERE id = ?').run(id)
  }
}
