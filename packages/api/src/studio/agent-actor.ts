import type { DatabaseSync } from 'node:sqlite'

import { AgentKeyStore } from '@kovar/db'
import type { Request } from 'express'

import type { Actor } from './context.js'

/**
 * Resolves who calls the studio routes: an agent with a key (`Authorization: Bearer kvr_…`), or
 * else whoever `person` says (the signed-in user). A wrong key is nobody, never the person.
 */
export function studioActor(db: DatabaseSync, person: (req: Request) => Actor | undefined) {
  const keys = new AgentKeyStore(db)
  return (req: Request): Actor | undefined => {
    const auth = req.get('authorization') ?? ''
    if (!auth.startsWith('Bearer ')) return person(req)
    const key = keys.verify(auth.slice(7))
    return key ? { id: key.handle, name: key.name, role: 'member', agent: { studioId: key.studioId } } : undefined
  }
}
