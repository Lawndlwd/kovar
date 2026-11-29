import type { DatabaseSync } from 'node:sqlite'

import { SprintStore } from '@kovar/db'
import { notFound } from '@kovar/jobs'
import { type Request, Router } from 'express'

import { SprintBody, SprintCountBody, SprintMoveBody } from '../body.js'
import { type Actor, param, studioContext } from './context.js'

/** The studio's sprints under /sprints: a goal over a few weeks, progress typed by day, its pieces. */
export function sprintsRoutes(db: DatabaseSync, actorOf: (req: Request) => Actor | undefined): Router {
  const r = Router({ mergeParams: true })
  const { ctx } = studioContext(db, actorOf)
  const sprints = new SprintStore(db)

  async function sprintCtx(req: Request, action: Parameters<typeof ctx>[1]) {
    const c = await ctx(req, action)
    const sprint = sprints.get(param(req, 'sprintId'))
    if (sprint?.studioId !== c.ws.name) throw notFound('Unknown sprint')
    return { ...c, sprint }
  }

  r.get('/sprints', async (req, res) => {
    const c = await ctx(req, 'read')
    res.json(sprints.list(c.ws.name).map((s) => Object.assign(s, { counts: sprints.counts(s.id) })))
  })

  r.post('/sprints', async (req, res) => {
    const c = await ctx(req, 'make')
    const s = sprints.add(c.ws.name, SprintBody.parse(req.body))
    c.changed()
    res.status(201).json(s)
  })

  r.put('/sprints/:sprintId', async (req, res) => {
    const c = await sprintCtx(req, 'make')
    const s = sprints.update(c.sprint.id, SprintBody.parse(req.body))
    c.changed()
    res.json(s)
  })

  r.delete('/sprints/:sprintId', async (req, res) => {
    const c = await sprintCtx(req, 'make')
    sprints.remove(c.sprint.id)
    c.changed()
    res.status(204).end()
  })

  r.put('/sprints/:sprintId/counts/:day', async (req, res) => {
    const c = await sprintCtx(req, 'make')
    sprints.setCount(c.sprint.id, param(req, 'day'), SprintCountBody.parse(req.body).value, c.actor.id)
    c.changed()
    res.json(sprints.counts(c.sprint.id))
  })

  r.post('/sprints/:sprintId/move', async (req, res) => {
    const c = await sprintCtx(req, 'make')
    const { to, pieceIds } = SprintMoveBody.parse(req.body)
    if (to && sprints.get(to)?.studioId !== c.ws.name) throw notFound('Unknown sprint')
    const moved = sprints.movePieces(c.sprint.id, to, pieceIds)
    c.changed()
    res.json({ moved })
  })

  return r
}
