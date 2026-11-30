import type { DatabaseSync } from 'node:sqlite'

import { type AgentConnection, AgentConnectionStore, StudioStore, UserStore } from '@kovar/db'
import { notFound } from '@kovar/jobs'
import { type Request, Router } from 'express'

import { connectionRole, studioRole } from './access.js'
import { type Actor, param, studioContext } from './context.js'

/**
 * The agents members signed in that reach this studio, under /connections (Studio settings ›
 * Agents): who they act as, what they may do here, what they did here, and revoking one. Revoking
 * ends it everywhere: an agent that may not work here shouldn't keep a token.
 */
export function connectionRoutes(db: DatabaseSync, actorOf: (req: Request) => Actor | undefined): Router {
  const r = Router({ mergeParams: true })
  const { ctx } = studioContext(db, actorOf)
  const connections = new AgentConnectionStore(db)
  const studios = new StudioStore(db)
  const users = new UserStore(db)

  /** The live connections that open `studioId`, each with its member and its role there. */
  const reaching = (studioId: string) =>
    connections.live().flatMap((c: AgentConnection) => {
      if (c.studioId !== null && c.studioId !== studioId) return []
      const user = users.get(c.userId)
      const own = user ? studioRole(user.role, studios.member(studioId, user.id)) : undefined
      if (!user || !own) return []
      return [{ ...c, member: { id: user.id, name: user.name }, role: connectionRole(own, c.access) }]
    })

  r.get('/connections', async (req, res) => {
    const c = await ctx(req, 'configure')
    const activity = connections.studioActivity(c.ws.name, 100)
    res.json(
      reaching(c.ws.name).map((x) =>
        Object.assign(x, { activity: activity.filter((a) => a.connectionId === x.id).slice(0, 10) }),
      ),
    )
  })

  r.delete('/connections/:id', async (req, res) => {
    const c = await ctx(req, 'configure')
    const target = reaching(c.ws.name).find((x) => x.id === param(req, 'id'))
    if (!target) throw notFound('Unknown agent')
    connections.revoke(target.id, c.actor.id)
    c.changed()
    res.status(204).end()
  })

  return r
}
