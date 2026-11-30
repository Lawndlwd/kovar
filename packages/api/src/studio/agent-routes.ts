import type { DatabaseSync } from 'node:sqlite'

import { EventStore, PageStore, PieceStore, PostStore } from '@kovar/db'
import { Router, type Request } from 'express'

import { DEFAULT_FEATURES } from '../settings.js'
import { seesChannel } from './access.js'
import { type Actor, studioContext } from './context.js'
import { mentionedHandles } from './mentions.js'
import { studioPeople } from './people.js'
import { summarize } from './view.js'

const HOUR = 3_600_000

/**
 * What agents (and the dashboard) need beyond the pieces: /mentions waiting for the calling agent,
 * /numbers/due (live posts whose numbers are due), and /stats (every post with its numbers).
 */
export function agentRoutes(
  db: DatabaseSync,
  actorOf: (req: Request) => Actor | undefined,
  /** When numbers are read after a post went live, in hours (KOVAR_NUMBERS_CHECKPOINTS). */
  checkpoints: number[] = DEFAULT_FEATURES.checkpoints,
  now: () => number = Date.now,
): Router {
  const r = Router({ mergeParams: true })
  const { ctx } = studioContext(db, actorOf)
  const pieces = new PieceStore(db)
  const pages = new PageStore(db)
  const events = new EventStore(db)
  const posts = new PostStore(db)
  const people = studioPeople(db)

  /** The pieces the caller sees, not dropped. */
  const visible = (studioId: string, channels: string[]) =>
    pieces.list(studioId).filter((p) => !p.droppedAt && seesChannel(channels, p.channelId))

  r.get('/mentions', async (req, res) => {
    const c = await ctx(req, 'read')
    // A key's agent is mentioned by its handle; a member (or an agent acting as them) by theirs.
    const self = c.actor.id
    const handle = c.actor.agent ? self : (people(c.ws.name).list.find((m) => m.userId === self)?.handle ?? self)
    const out = []
    for (const p of visible(c.ws.name, c.channels)) {
      const evs = events.forPiece(p.id)
      const ps = pages.forPiece(p.id)
      const answered = (at: number) =>
        evs.some((e) => e.userId === self && e.createdAt >= at) ||
        ps.some((pg) => pg.updatedBy === self && pg.updatedAt >= at)
      const line = (text: string) =>
        text
          .split('\n')
          .find((l) => l.includes(`@${handle}`))
          ?.trim() ?? ''
      for (const pg of ps)
        if (mentionedHandles(pg.body).includes(handle) && pg.updatedBy !== self && !answered(pg.updatedAt))
          out.push({ pieceId: p.id, title: p.title, where: `page ${pg.name}`, text: line(pg.body), at: pg.updatedAt })
      for (const e of evs)
        if (
          e.kind === 'comment' &&
          e.userId !== self &&
          mentionedHandles(e.text).includes(handle) &&
          !answered(e.createdAt)
        )
          out.push({ pieceId: p.id, title: p.title, where: 'a comment', text: line(e.text), at: e.createdAt })
    }
    res.json(out.toSorted((a, b) => a.at - b.at))
  })

  r.get('/numbers/due', async (req, res) => {
    const c = await ctx(req, 'read')
    const list = visible(c.ws.name, c.channels)
    const live = posts.forStudio(c.ws.name).filter((p) => p.state === 'live' && p.postedAt && p.url)
    const have = posts.numbers(live.map((p) => p.id))
    const due = live.flatMap((p) => {
      const piece = list.find((x) => x.id === p.pieceId)
      if (!piece || !p.postedAt) return []
      const posted = p.postedAt
      return checkpoints
        .filter((h) => posted + h * HOUR <= now() && !have.some((n) => n.postId === p.id && n.hours === h))
        .map((hours) => ({
          pieceId: piece.id,
          postId: p.id,
          title: piece.title,
          platform: p.platform,
          url: p.url,
          postedAt: p.postedAt,
          hours,
        }))
    })
    res.json(due)
  })

  r.get('/stats', async (req, res) => {
    const c = await ctx(req, 'read')
    const all = posts.forStudio(c.ws.name)
    const list = visible(c.ws.name, c.channels)
    const numbers = posts.numbers(all.map((p) => p.id))
    res.json(
      all.flatMap((p) => {
        const piece = list.find((x) => x.id === p.pieceId)
        if (!piece) return []
        return [
          {
            postId: p.id,
            piece: summarize(piece, c.config, []),
            platform: p.platform,
            state: p.state,
            url: p.url,
            postedAt: p.postedAt,
            numbers: numbers.filter((n) => n.postId === p.id),
          },
        ]
      }),
    )
  })

  return r
}
