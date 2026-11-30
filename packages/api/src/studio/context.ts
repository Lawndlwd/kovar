import type { DatabaseSync } from 'node:sqlite'

import { type AgentAccess, PieceStore, type Role, StudioStore } from '@kovar/db'
import { httpError, notFound } from '@kovar/jobs'
import type { Request } from 'express'

import { announce } from '../events.js'
import { wsOf } from '../workspace-param.js'
import { type AccessRole, can, connectionRole, seesChannel, type StudioAction, studioRole } from './access.js'

/**
 * Who is making the request: a signed-in user (or the local user of insecure dev), an agent
 * working with a studio key (`agent`: its id is its handle, and it only reaches `studioId`), or an
 * agent a member signed in (`connection`: it is that member, limited to `access` and, when set,
 * `studioId`).
 */
export type Actor = {
  id: string
  name: string
  role: Role
  agent?: { studioId: string | null }
  connection?: { id: string; name: string; studioId: string | null; access: AgentAccess }
}

/** Whether the caller is an agent (a key, or signed in by a member), not the person at the keyboard. */
export const isAgent = (actor: Actor) => actor.agent !== undefined || actor.connection !== undefined

/** A route parameter, as a string. */
export const param = (req: Request, name: string): string => {
  const v: unknown = Reflect.get(req.params, name)
  return typeof v === 'string' ? v : ''
}

/**
 * Resolves, for each studio request, the workspace's studio, the caller and what they may do
 * there: `ctx` throws 401/403/404 unless they may do `action`; `pieceCtx` also finds the `:id`
 * piece among those they can see.
 */
export function studioContext(db: DatabaseSync, actorOf: (req: Request) => Actor | undefined) {
  const studios = new StudioStore(db)
  const pieces = new PieceStore(db)

  async function ctx(req: Request, action: StudioAction) {
    // Who first: a caller without a session or key learns nothing, not even if the workspace exists.
    const actor = actorOf(req)
    if (!actor) throw httpError(401, 'Sign in required')
    const ws = await wsOf(req)
    const config = studios.config(ws.name)
    if (!config) throw notFound('This workspace is not a studio yet')
    if (actor.agent && actor.agent.studioId !== null && actor.agent.studioId !== ws.name)
      throw httpError(403, "This key doesn't open this studio")
    const via = actor.connection
    if (via && via.studioId !== null && via.studioId !== ws.name)
      throw httpError(403, "This agent's sign-in doesn't open this studio")
    const member = actor.agent ? undefined : studios.member(ws.name, actor.id)
    const own: AccessRole | undefined = actor.agent ? 'agent' : studioRole(actor.role, member)
    if (!own) throw httpError(403, 'You are not a member of this studio')
    const role = via && own !== 'agent' ? connectionRole(own, via.access) : own
    if (!can(role, action)) throw httpError(403, `Your role (${role}) can't do that here`)
    const channels = own === 'owner' ? [] : (member?.channels ?? [])
    const changed = () => announce(ws.path, '.kovar/studio')
    return { ws, actor, config, role, channels, changed }
  }

  async function pieceCtx(req: Request, action: StudioAction, name = 'id') {
    const c = await ctx(req, action)
    const piece = pieces.get(param(req, name))
    if (!piece || piece.studioId !== c.ws.name) throw notFound('Unknown piece')
    if (!seesChannel(c.channels, piece.channelId)) {
      // Reading a piece of a channel your role leaves out says which channel (so you can ask for
      // it); anything else about it stays unknown.
      const channel = c.config.channels.find((ch) => ch.id === piece.channelId)?.name
      if (action === 'read' && channel) throw httpError(403, `This piece is in the ${channel} channel`)
      throw notFound('Unknown piece')
    }
    return { ...c, piece }
  }

  return { ctx, pieceCtx }
}
