import type { DatabaseSync } from 'node:sqlite'

import { type AgentConnection, AgentConnectionStore, CONNECTION_TOKEN_PREFIX, type UserRow, UserStore } from '@kovar/db'
import type { Request } from 'express'

/** An agent a member signed in (`kovar login`), and the member it acts as. */
export type SignedAgent = { connection: AgentConnection; user: UserRow }

/** The token of `Authorization: Bearer kva_…`, if the request carries one. */
export function connectionToken(req: Request): string | undefined {
  const auth = req.get('authorization') ?? ''
  return auth.startsWith(`Bearer ${CONNECTION_TOKEN_PREFIX}`) ? auth.slice(7) : undefined
}

/**
 * Resolves the signed-in agent behind a request's token, once per request (the audit and the routes
 * ask the same question). Undefined: no token, or one that is unknown, revoked or expired.
 */
export function signedAgents(db: DatabaseSync) {
  const connections = new AgentConnectionStore(db)
  const users = new UserStore(db)
  const seen = new WeakMap<Request, SignedAgent | null>()
  return (req: Request): SignedAgent | undefined => {
    const known = seen.get(req)
    if (known !== undefined) return known ?? undefined
    const token = connectionToken(req)
    const connection = token ? connections.verify(token) : undefined
    const user = connection ? users.get(connection.userId) : undefined
    const found = connection && user ? { connection, user } : null
    seen.set(req, found)
    return found ?? undefined
  }
}
