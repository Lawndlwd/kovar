/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import { createHash, randomBytes } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

import { studioError } from './errors.js'
import { newId } from './json.js'

/** A key an agent works in a studio with. The token itself is shown once and never stored. */
export type AgentKey = {
  id: string
  studioId: string
  /** Where it runs: "Claude Code · Mac". */
  name: string
  /** How it signs and is mentioned: "claude-code". */
  handle: string
  createdBy: string
  createdAt: number
  lastUsedAt: number | null
}

type KeyRow = {
  id: string
  studio_id: string
  name: string
  handle: string
  created_by: string
  created_at: number
  last_used_at: number | null
}

const toKey = (r: KeyRow): AgentKey => ({
  id: r.id,
  studioId: r.studio_id,
  name: r.name,
  handle: r.handle,
  createdBy: r.created_by,
  createdAt: r.created_at,
  lastUsedAt: r.last_used_at,
})

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

/** Tokens start with this, so a leaked one is easy to recognize (and to search for). */
const AGENT_TOKEN_PREFIX = 'kvr_'

const HANDLE = /^[a-z0-9][a-z0-9-]{0,31}$/

export class AgentKeyStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  /** A new key; the returned token is the only copy. */
  create(studioId: string, name: string, handle: string, by: string): { key: AgentKey; token: string } {
    const clean = name.trim()
    if (!clean) throw studioError(400, 'A key needs a name: where the agent runs')
    if (!HANDLE.test(handle)) throw studioError(400, 'A handle is lowercase letters, digits and dashes')
    const id = newId()
    const token = `${AGENT_TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`
    this.db
      .prepare(
        'INSERT INTO agent_keys (id, studio_id, name, handle, token_hash, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(id, studioId, clean, handle, hash(token), by, this.now())
    const key = this.list(studioId).find((k) => k.id === id)
    if (!key) throw new Error('key not saved')
    return { key, token }
  }

  /** The studio's live keys, newest first. */
  list(studioId: string): AgentKey[] {
    return (
      this.db
        .prepare('SELECT * FROM agent_keys WHERE studio_id = ? AND revoked_at IS NULL ORDER BY created_at DESC')
        .all(studioId) as KeyRow[]
    ).map(toKey)
  }

  /** The live key behind a token (noting it was used), or undefined. */
  verify(token: string): AgentKey | undefined {
    if (!token.startsWith(AGENT_TOKEN_PREFIX)) return undefined
    const r = this.db
      .prepare('SELECT * FROM agent_keys WHERE token_hash = ? AND revoked_at IS NULL')
      .get(hash(token)) as KeyRow | undefined
    if (!r) return undefined
    this.db.prepare('UPDATE agent_keys SET last_used_at = ? WHERE id = ?').run(this.now(), r.id)
    return toKey({ ...r, last_used_at: this.now() })
  }

  revoke(id: string): boolean {
    return (
      Number(
        this.db.prepare('UPDATE agent_keys SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL').run(this.now(), id)
          .changes,
      ) > 0
    )
  }
}
