import type { DatabaseSync } from 'node:sqlite'

import { AgentKeyStore } from '@kovar/db'
import type { Request } from 'express'

import { type SignedAgent, signedAgents } from '../agent/signed-agent.js'
import type { Actor } from './context.js'

/**
 * Resolves who calls the studio routes: an agent with a studio key (`Authorization: Bearer kvr_…`),
 * an agent a member signed in (`Bearer kva_…`: it acts as that member, within what they granted),
 * or else whoever `person` says (the signed-in user). A wrong token is nobody, never the person.
 */
export function studioActor(
  db: DatabaseSync,
  person: (req: Request) => Actor | undefined,
  agentOf: (req: Request) => SignedAgent | undefined = signedAgents(db),
) {
  const keys = new AgentKeyStore(db)
  return (req: Request): Actor | undefined => {
    const auth = req.get('authorization') ?? ''
    if (!auth.startsWith('Bearer ')) return person(req)
    const signed = agentOf(req)
    if (signed) {
      const { connection: c, user } = signed
      return {
        id: user.id,
        name: user.name,
        role: user.role,
        connection: { id: c.id, name: c.name, studioId: c.studioId, access: c.access },
      }
    }
    const key = keys.verify(auth.slice(7))
    return key ? { id: key.handle, name: key.name, role: 'member', agent: { studioId: key.studioId } } : undefined
  }
}
