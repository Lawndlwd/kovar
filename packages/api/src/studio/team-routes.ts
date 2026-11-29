import type { DatabaseSync } from 'node:sqlite'

import { AgentKeyStore, StudioStore, UserStore } from '@kovar/db'
import { httpError, notFound } from '@kovar/jobs'
import { type Request, Router } from 'express'

import { AgentKeyBody, MemberBody } from '../body.js'
import { type Actor, param, studioContext } from './context.js'
import { AI_HANDLE, memberHandles } from './mentions.js'

/**
 * Who works in the studio, under /people, /members and /agents: kovar's users to pick from, their
 * studio role and channels, and the keys agents (Claude Code, scripts) work with.
 */
export function teamRoutes(db: DatabaseSync, actorOf: (req: Request) => Actor | undefined): Router {
  const r = Router({ mergeParams: true })
  const { ctx } = studioContext(db, actorOf)
  const studios = new StudioStore(db)
  const users = new UserStore(db)
  const keys = new AgentKeyStore(db)

  r.get('/people', async (req, res) => {
    await ctx(req, 'members')
    res.json(
      users.list().map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        passkeys: users.credentials(u.id).map((c) => c.name),
        lastSeen: users.lastSeen(u.id),
      })),
    )
  })

  r.put('/members/:userId', async (req, res) => {
    const c = await ctx(req, 'members')
    const user = users.get(param(req, 'userId'))
    if (!user) throw notFound('Unknown person')
    if (user.role === 'owner' || user.role === 'admin')
      throw httpError(409, `${user.name} is a kovar ${user.role}: they own every studio`)
    const { role, channels } = MemberBody.parse(req.body)
    const known = new Set(c.config.channels.map((ch) => ch.id))
    if (channels.some((id) => !known.has(id))) throw notFound('Unknown channel')
    studios.setMember(c.ws.name, user.id, role, channels)
    c.changed()
    res.status(204).end()
  })

  r.delete('/members/:userId', async (req, res) => {
    const c = await ctx(req, 'members')
    if (!studios.member(c.ws.name, param(req, 'userId'))) throw notFound('Not a member')
    studios.removeMember(c.ws.name, param(req, 'userId'))
    c.changed()
    res.status(204).end()
  })

  r.get('/agents', async (req, res) => {
    const c = await ctx(req, 'configure')
    res.json(keys.list(c.ws.name))
  })

  r.post('/agents', async (req, res) => {
    const c = await ctx(req, 'configure')
    const { name, handle } = AgentKeyBody.parse(req.body)
    const people = users
      .list()
      .filter((u) => studios.member(c.ws.name, u.id) !== undefined || u.role === 'owner' || u.role === 'admin')
    if (handle === AI_HANDLE) throw httpError(409, '@ai is kovar’s own AI: pick another')
    if (memberHandles(people.map((u) => ({ userId: u.id, name: u.name }))).has(handle))
      throw httpError(409, `@${handle} is a member's handle: pick another`)
    const made = keys.create(c.ws.name, name, handle, c.actor.id)
    c.changed()
    res.status(201).json(made)
  })

  r.delete('/agents/:keyId', async (req, res) => {
    const c = await ctx(req, 'configure')
    if (!keys.list(c.ws.name).some((k) => k.id === param(req, 'keyId'))) throw notFound('Unknown key')
    keys.revoke(param(req, 'keyId'))
    c.changed()
    res.status(204).end()
  })

  return r
}
