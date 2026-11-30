import type { DatabaseSync } from 'node:sqlite'

import {
  type AgentConnection,
  AgentConnectionStore,
  DEVICE_POLL_SECONDS,
  type Role,
  StudioStore,
  UserStore,
} from '@kovar/db'
import { httpError, notFound } from '@kovar/jobs'
import express, { type Request, Router } from 'express'

import { FailureLimiter } from '../auth/limiter.js'
import { DeviceApproveBody, DevicePollBody, DeviceStartBody } from '../body.js'
import { connectionRole, studioRole } from '../studio/access.js'
import { param } from '../studio/context.js'
import type { SignedAgent } from './signed-agent.js'

/** The person at the keyboard (a session, never an agent's token). */
type Person = { id: string; name: string; role: Role }

/** Where the member approves an agent, on the app's own address. */
const CONNECT_PATH = '/connect'

/** The AI's memory and jobs reach across studios: only kovar's owners and admins may hand them to an agent. */
export const mayGrantAi = (role: Role) => role === 'owner' || role === 'admin'

export type AgentRouteOptions = {
  /** The signed-in person, from their session; agents' tokens never count. */
  personOf: (req: Request) => Person | undefined
  /** The agent a request's `Bearer kva_…` token belongs to. */
  agentOf: (req: Request) => SignedAgent | undefined
  /** The caller's address (Cloudflare's view behind Access). */
  ipOf: (req: Request) => string
  /** Whether kovar runs with its AI (memory and jobs exist). */
  ai: boolean
  now?: () => number
}

/**
 * Signing an agent in, as a member, under /kovar/api/agent (the device flow of RFC 8628):
 *   1. the agent asks for a code (POST /device) and shows it with the address of the approval page;
 *   2. the member, signed in, opens it, checks the code and approves (/requests/:code/approve),
 *      choosing where it works, what it may do and for how long;
 *   3. the agent, asking every few seconds (POST /token), gets its token once.
 * Then /me tells an agent who it is, /logout ends it; /connections lists and revokes a member's agents.
 */
export function agentRoutes(db: DatabaseSync, opts: AgentRouteOptions): Router {
  const r = Router()
  r.use(express.json({ limit: '16kb' }))
  const now = opts.now ?? Date.now
  const connections = new AgentConnectionStore(db, now)
  const studios = new StudioStore(db)
  const users = new UserStore(db)
  // Starting sign-ins is free of a session: a few per address, then a wait that grows.
  const starts = new FailureLimiter(now)

  /** The studios a person works in, with their role in each. */
  const studiosOf = (p: Person) =>
    studios.list().flatMap((s) => {
      const role = studioRole(p.role, studios.member(s.id, p.id))
      return role ? [{ id: s.id, name: s.name, role }] : []
    })

  const needPerson = (req: Request) => {
    const p = opts.personOf(req)
    if (!p) throw httpError(401, 'Sign in required')
    return p
  }

  const needAgent = (req: Request) => {
    const a = opts.agentOf(req)
    if (!a) throw httpError(401, 'This sign-in has ended: run `kovar login` again')
    return a
  }

  /** A connection as the app lists it, with its studio's name and what it did lately. */
  const view = (c: AgentConnection, activity = 10) => ({
    ...c,
    studioName: c.studioId ? (studios.get(c.studioId)?.name ?? c.studioId) : null,
    activity: connections.activity(c.id, activity),
  })

  // ── the agent's side (no session: it has none yet) ──

  r.post('/device', (req, res) => {
    const ip = opts.ipOf(req)
    const wait = starts.retryAfter([ip])
    if (wait > 0) throw Object.assign(httpError(429, 'Too many sign-ins, try again later'), { retryAfter: wait })
    starts.fail([ip])
    const { client } = DeviceStartBody.parse(req.body ?? {})
    const made = connections.startDevice(client, ip)
    res.json({
      deviceCode: made.deviceCode,
      userCode: made.userCode,
      verificationPath: CONNECT_PATH,
      expiresIn: Math.round((made.expiresAt - now()) / 1000),
      interval: DEVICE_POLL_SECONDS,
    })
  })

  r.post('/token', (req, res) => {
    const out = connections.poll(DevicePollBody.parse(req.body).deviceCode)
    switch (out.state) {
      case 'approved': {
        const user = users.get(out.connection.userId)
        res.json({ token: out.token, connection: out.connection, user: { id: user?.id, name: user?.name } })
        return
      }
      case 'pending':
        throw httpError(400, 'authorization_pending')
      case 'slow_down':
        throw httpError(400, 'slow_down')
      case 'denied':
        throw httpError(403, 'access_denied')
      case 'expired':
        throw httpError(400, 'expired_token')
    }
  })

  r.get('/me', (req, res) => {
    const { connection, user } = needAgent(req)
    const reach = studiosOf(user)
      .filter((s) => connection.studioId === null || s.id === connection.studioId)
      .map((s) => Object.assign(s, { role: connectionRole(s.role, connection.access) }))
    res.json({
      connection,
      user: { id: user.id, name: user.name, role: user.role },
      studios: reach,
      ai: connection.ai && opts.ai && mayGrantAi(user.role),
    })
  })

  r.post('/logout', (req, res) => {
    const { connection, user } = needAgent(req)
    connections.revoke(connection.id, user.id)
    res.status(204).end()
  })

  // ── the member's side (signed in, in the web app) ──

  r.get('/requests/:code', (req, res) => {
    const p = needPerson(req)
    const d = connections.device(param(req, 'code'))
    if (!d) throw notFound('This code has expired or was already used')
    res.json({
      ...d,
      // A request from another address than yours may be someone else's: the page says so.
      sameAddress: d.ip === opts.ipOf(req),
      studios: studiosOf(p),
      ai: opts.ai && mayGrantAi(p.role),
    })
  })

  r.post('/requests/:code/approve', (req, res) => {
    const p = needPerson(req)
    const body = DeviceApproveBody.parse(req.body)
    if (body.studioId !== null && !studiosOf(p).some((s) => s.id === body.studioId))
      throw httpError(403, 'You are not a member of this studio')
    if (body.ai && !(opts.ai && mayGrantAi(p.role)))
      throw httpError(403, "Only kovar's owners and admins can give an agent the AI's memory and jobs")
    const made = connections.approve(param(req, 'code'), { ...body, userId: p.id })
    res.status(201).json(made)
  })

  r.post('/requests/:code/deny', (req, res) => {
    needPerson(req)
    if (!connections.deny(param(req, 'code'))) throw notFound('This code has expired or was already used')
    res.status(204).end()
  })

  r.get('/connections', (req, res) => {
    const p = needPerson(req)
    res.json(connections.forUser(p.id).map((c) => view(c)))
  })

  r.delete('/connections/:id', (req, res) => {
    const p = needPerson(req)
    const c = connections.get(param(req, 'id'))
    if (!c || c.userId !== p.id) throw notFound('Unknown agent')
    connections.revoke(c.id, p.id)
    res.status(204).end()
  })

  return r
}
