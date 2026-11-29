import type { DatabaseSync } from 'node:sqlite'

import {
  AgentKeyStore,
  EventStore,
  FileStore,
  NotificationStore,
  PageStore,
  PieceStore,
  PostStore,
  SprintStore,
  StudioStore,
  UserStore,
} from '@kovar/db'
import { httpError, notFound } from '@kovar/jobs'
import express, { type Request, Router } from 'express'

import {
  ChannelBody,
  CommentBody,
  DropBody,
  LinksBody,
  StageMoveBody,
  NumbersBody,
  PageCreateBody,
  PageSaveBody,
  PieceCreateBody,
  PiecePatchBody,
  SendBackBody,
  SeriesBody,
  StagesBody,
  StudioBody,
} from '../body.js'
import type { Outbox } from '../mail/outbox.js'
import type { TemplateDrafter } from '../mail/template-draft.js'
import { wsOf } from '../workspace-param.js'
import { seesChannel } from './access.js'
import { agentMayMove } from './agent-moves.js'
import { agentRoutes } from './agent-routes.js'
import { type Actor, param, studioContext } from './context.js'
import type { FileStorage } from './file-storage.js'
import { filesRoutes } from './files-routes.js'
import { AI_HANDLE, memberHandles, newMentions } from './mentions.js'
import { outreachRoutes } from './outreach-routes.js'
import { checkPostLink } from './post-link.js'
import { sprintsRoutes } from './sprints-routes.js'
import { teamRoutes } from './team-routes.js'
import { fileView, inbox, summarize } from './view.js'

/**
 * A studio's API, under /ws/:ws/studio: settings (channels, series, pipeline), pieces and their
 * pages, review (approve, send back), comments, posts and numbers, and the Inbox. Every write is
 * checked against the caller's studio role and channels, and announced to the open pages.
 */
export function studioRoutes(
  db: DatabaseSync,
  actorOf: (req: Request) => Actor | undefined,
  files: { storage: FileStorage; maxUpload: number; checkpoints?: number[] },
  /** Emails to the studio's contacts: sent with `outbox` (email set up), drafted with `drafter` (the AI on). */
  outreach: { outbox?: Outbox | undefined; drafter?: TemplateDrafter | undefined } = {},
): Router {
  const r = Router({ mergeParams: true })
  r.use(express.json({ limit: '2mb' }))
  r.use(filesRoutes(db, actorOf, files.storage, files.maxUpload))
  r.use(sprintsRoutes(db, actorOf))
  r.use(teamRoutes(db, actorOf))
  r.use(agentRoutes(db, actorOf, files.checkpoints))
  r.use(outreachRoutes(db, actorOf, outreach.outbox, outreach.drafter))
  const studios = new StudioStore(db)
  const pieces = new PieceStore(db)
  const pages = new PageStore(db)
  const events = new EventStore(db)
  const posts = new PostStore(db)
  const notes = new NotificationStore(db)
  const users = new UserStore(db)
  const library = new FileStore(db)
  const sprints = new SprintStore(db)
  const agentKeys = new AgentKeyStore(db)

  const { ctx, pieceCtx } = studioContext(db, actorOf)

  /** Members with their names and mention handles, and the studio's agents (each mentioned by its own handle). */
  function people(studioId: string) {
    const agents = [
      ...new Map(agentKeys.list(studioId).map((k) => [k.handle, { handle: k.handle, name: k.name }])).values(),
    ]
    const all = users.list()
    const members = studios.members(studioId).flatMap((m) => {
      const u = all.find((x) => x.id === m.userId)
      return u ? [{ userId: u.id, name: u.name, role: m.role, channels: m.channels }] : []
    })
    const owners = all
      .filter((u) => (u.role === 'owner' || u.role === 'admin') && !members.some((m) => m.userId === u.id))
      .map((u) => ({ userId: u.id, name: u.name, role: 'owner' as const, channels: [] }))
    const everyone = [...members, ...owners]
    const handles = memberHandles(everyone, [AI_HANDLE, ...agents.map((a) => a.handle)])
    const handleOf = new Map([...handles].map(([handle, userId]) => [userId, handle]))
    const list = everyone.map((m) => Object.assign(m, { handle: handleOf.get(m.userId) ?? '' }))
    return { list, handles, agents }
  }

  /** Tells each newly mentioned member (not the writer, and only if they can see the piece). */
  function notifyMentions(
    studioId: string,
    pieceId: string,
    channelId: string | null,
    before: string,
    after: string,
    actor: Actor,
    where: string,
  ) {
    const { list, handles } = people(studioId)
    const key = pieces.get(pieceId)
    for (const h of newMentions(before, after)) {
      const userId = handles.get(h)
      const m = list.find((x) => x.userId === userId)
      if (!m || m.userId === actor.id || !seesChannel(m.channels, channelId)) continue
      const line =
        after
          .split('\n')
          .find((l) => l.includes(`@${h}`))
          ?.trim() ?? ''
      notes.notify({
        userId: m.userId,
        studioId,
        pieceId,
        kind: 'mention',
        text: `${actor.name} in ${where}${key ? ` · ${key.title}` : ''}: “${line.slice(0, 200)}”`,
        by: actor.id,
      })
    }
  }

  // ── the studio ──

  r.get('/', async (req, res) => {
    const c = await ctx(req, 'read')
    const visible = c.config.channels.filter((ch) => seesChannel(c.channels, ch.id))
    res.json({
      ...c.config,
      channels: visible,
      members: people(c.ws.name).list,
      agents: people(c.ws.name).agents,
      me: { userId: c.actor.id, role: c.role, channels: c.channels },
    })
  })

  r.post('/', async (req, res) => {
    const actor = actorOf(req)
    if (!actor) throw httpError(401, 'Sign in required')
    const ws = await wsOf(req)
    if (actor.agent || (actor.role !== 'owner' && actor.role !== 'admin'))
      throw httpError(403, 'Only an owner or admin can start a studio')
    if (studios.get(ws.name)) throw httpError(409, 'This workspace is already a studio')
    const { name } = StudioBody.parse(req.body)
    res.status(201).json(studios.create(ws.name, name, actor.id))
  })

  r.patch('/', async (req, res) => {
    const c = await ctx(req, 'configure')
    studios.rename(c.ws.name, StudioBody.parse(req.body).name)
    c.changed()
    res.status(204).end()
  })

  // ── settings ──

  r.post('/channels', async (req, res) => {
    const c = await ctx(req, 'configure')
    const ch = studios.addChannel(c.ws.name, ChannelBody.parse(req.body))
    c.changed()
    res.status(201).json(ch)
  })

  r.put('/channels/:id', async (req, res) => {
    const c = await ctx(req, 'configure')
    if (!c.config.channels.some((ch) => ch.id === param(req, 'id'))) throw notFound('Unknown channel')
    const ch = studios.updateChannel(param(req, 'id'), ChannelBody.parse(req.body))
    c.changed()
    res.json(ch)
  })

  r.delete('/channels/:id', async (req, res) => {
    const c = await ctx(req, 'configure')
    if (!c.config.channels.some((ch) => ch.id === param(req, 'id'))) throw notFound('Unknown channel')
    studios.removeChannel(param(req, 'id'))
    c.changed()
    res.status(204).end()
  })

  r.post('/series', async (req, res) => {
    const c = await ctx(req, 'configure')
    const body = SeriesBody.parse(req.body)
    if (c.config.series.some((s) => s.key === body.key)) throw httpError(409, `The key ${body.key} is already used`)
    const s = studios.addSeries(c.ws.name, body)
    c.changed()
    res.status(201).json(s)
  })

  r.put('/series/:id', async (req, res) => {
    const c = await ctx(req, 'configure')
    const body = SeriesBody.parse(req.body)
    if (!c.config.series.some((s) => s.id === param(req, 'id'))) throw notFound('Unknown series')
    if (c.config.series.some((s) => s.key === body.key && s.id !== param(req, 'id')))
      throw httpError(409, `The key ${body.key} is already used`)
    const s = studios.updateSeries(param(req, 'id'), body)
    c.changed()
    res.json(s)
  })

  r.delete('/series/:id', async (req, res) => {
    const c = await ctx(req, 'configure')
    if (!c.config.series.some((s) => s.id === param(req, 'id'))) throw notFound('Unknown series')
    if (!studios.removeSeries(param(req, 'id'))) throw httpError(409, 'This series has pieces: it can only be renamed')
    c.changed()
    res.status(204).end()
  })

  r.put('/stages', async (req, res) => {
    const c = await ctx(req, 'configure')
    const stages = studios.setStages(c.ws.name, StagesBody.parse(req.body))
    c.changed()
    res.json(stages)
  })

  // ── pieces ──

  r.get('/pieces', async (req, res) => {
    const c = await ctx(req, 'read')
    const all = posts.forStudio(c.ws.name)
    const extra = { files: library.list(c.ws.name), numbers: posts.numbers(all.map((p) => p.id)) }
    res.json(
      pieces
        .list(c.ws.name)
        .filter((p) => seesChannel(c.channels, p.channelId))
        .map((p) => summarize(p, c.config, all, extra)),
    )
  })

  r.post('/pieces', async (req, res) => {
    const c = await ctx(req, 'make')
    const { sprintId, ...body } = PieceCreateBody.parse(req.body)
    if (sprintId && sprints.get(sprintId)?.studioId !== c.ws.name) throw notFound('Unknown sprint')
    const made = pieces.create(c.ws.name, body, c.actor.id)
    const piece = sprintId ? pieces.update(made.id, { sprintId }) : made
    if (body.description)
      notifyMentions(c.ws.name, piece.id, piece.channelId, '', body.description, c.actor, 'a new piece')
    c.changed()
    res.status(201).json(summarize(piece, c.config, []))
  })

  r.get('/pieces/:id', async (req, res) => {
    const c = await pieceCtx(req, 'read')
    const list = posts.forPiece(c.piece.id)
    res.json({
      piece: summarize(c.piece, c.config, list),
      fields: c.piece.fields,
      droppedReason: c.piece.droppedReason,
      createdBy: c.piece.createdBy,
      pages: pages.forPiece(c.piece.id),
      events: events.forPiece(c.piece.id),
      posts: list,
      numbers: posts.numbers(list.map((p) => p.id)),
      files: library.forPiece(c.piece.id).map(fileView),
    })
  })

  r.patch('/pieces/:id', async (req, res) => {
    const c = await pieceCtx(req, 'make')
    const patch = PiecePatchBody.parse(req.body)
    if (patch.sprintId && sprints.get(patch.sprintId)?.studioId !== c.ws.name) throw notFound('Unknown sprint')
    if (patch.channelId && !c.config.channels.some((ch) => ch.id === patch.channelId)) throw notFound('Unknown channel')
    const p = pieces.update(c.piece.id, patch)
    c.changed()
    res.json(summarize(p, c.config, posts.forPiece(p.id)))
  })

  r.post('/pieces/:id/move', async (req, res) => {
    const c = await pieceCtx(req, 'make')
    const { stageId } = StageMoveBody.parse(req.body)
    if (c.actor.agent) agentMayMove(c.config.stages, c.piece.stageId, stageId)
    const p = pieces.move(c.piece.id, stageId, c.actor.id)
    c.changed()
    res.json(summarize(p, c.config, posts.forPiece(p.id)))
  })

  // Someone whose role leaves out a piece's channel asks the studio's owners to add it.
  r.post('/pieces/:id/ask-access', async (req, res) => {
    const c = await ctx(req, 'read')
    const piece = pieces.get(param(req, 'id'))
    if (!piece || piece.studioId !== c.ws.name) throw notFound('Unknown piece')
    if (seesChannel(c.channels, piece.channelId)) throw httpError(409, 'You already see this piece')
    const channel = c.config.channels.find((ch) => ch.id === piece.channelId)?.name ?? 'its'
    const owners = people(c.ws.name).list.filter((m) => m.role === 'owner' && m.userId !== c.actor.id)
    for (const o of owners)
      notes.notify({
        userId: o.userId,
        studioId: c.ws.name,
        pieceId: piece.id,
        kind: 'access',
        text: `${c.actor.name} asks to see the ${channel} channel`,
        by: c.actor.id,
      })
    c.changed()
    res.json({ asked: owners.map((o) => o.name) })
  })

  r.post('/pieces/:id/approve', async (req, res) => {
    const c = await pieceCtx(req, 'review')
    const p = pieces.approve(c.piece.id, c.actor.id)
    c.changed()
    res.json(summarize(p, c.config, posts.forPiece(p.id)))
  })

  r.post('/pieces/:id/send-back', async (req, res) => {
    const c = await pieceCtx(req, 'review')
    const body = SendBackBody.parse(req.body)
    const p = pieces.sendBack(c.piece.id, body.note, c.actor.id, body.stageId)
    if (c.piece.createdBy !== c.actor.id && users.get(c.piece.createdBy))
      notes.notify({
        userId: c.piece.createdBy,
        studioId: c.ws.name,
        pieceId: p.id,
        kind: 'sent-back',
        text: `${c.actor.name} sent it back: “${body.note.slice(0, 200)}”`,
        by: c.actor.id,
      })
    c.changed()
    res.json(summarize(p, c.config, posts.forPiece(p.id)))
  })

  r.post('/pieces/:id/drop', async (req, res) => {
    const c = await pieceCtx(req, 'make')
    const p = pieces.drop(c.piece.id, DropBody.parse(req.body).reason, c.actor.id)
    c.changed()
    res.json(summarize(p, c.config, posts.forPiece(p.id)))
  })

  r.post('/pieces/:id/restore', async (req, res) => {
    const c = await pieceCtx(req, 'make')
    const p = pieces.restore(c.piece.id, c.actor.id)
    c.changed()
    res.json(summarize(p, c.config, posts.forPiece(p.id)))
  })

  // ── pages ──

  r.post('/pieces/:id/pages', async (req, res) => {
    const c = await pieceCtx(req, 'make')
    const page = pages.add(c.piece.id, PageCreateBody.parse(req.body).name, c.actor.id)
    c.changed()
    res.status(201).json(page)
  })

  r.put('/pieces/:id/pages/:pageId', async (req, res) => {
    const c = await pieceCtx(req, 'make')
    const before = pages.get(param(req, 'pageId'))
    if (!before || before.pieceId !== c.piece.id) throw notFound('Unknown page')
    const { body, baseVersion } = PageSaveBody.parse(req.body)
    const page = pages.save(before.id, body, baseVersion, c.actor.id)
    if (page.version !== before.version) {
      pieces.touch(c.piece.id)
      notifyMentions(c.ws.name, c.piece.id, c.piece.channelId, before.body, page.body, c.actor, page.name)
      c.changed()
    }
    res.json(page)
  })

  r.patch('/pieces/:id/pages/:pageId', async (req, res) => {
    const c = await pieceCtx(req, 'make')
    const page = pages.get(param(req, 'pageId'))
    if (!page || page.pieceId !== c.piece.id) throw notFound('Unknown page')
    const renamed = pages.rename(page.id, PageCreateBody.parse(req.body).name)
    c.changed()
    res.json(renamed)
  })

  r.delete('/pieces/:id/pages/:pageId', async (req, res) => {
    const c = await pieceCtx(req, 'make')
    const page = pages.get(param(req, 'pageId'))
    if (!page || page.pieceId !== c.piece.id) throw notFound('Unknown page')
    if (pages.forPiece(c.piece.id).length === 1) throw httpError(409, 'A piece keeps at least one page')
    pages.remove(page.id)
    c.changed()
    res.status(204).end()
  })

  // ── comments ──

  r.post('/pieces/:id/comments', async (req, res) => {
    const c = await pieceCtx(req, 'comment')
    const body = CommentBody.parse(req.body)
    const e = events.add(c.piece.id, 'comment', c.actor.id, body.text, {}, body.videoAt)
    notifyMentions(c.ws.name, c.piece.id, c.piece.channelId, '', body.text, c.actor, 'a comment')
    c.changed()
    res.status(201).json(e)
  })

  r.delete('/pieces/:id/comments/:eventId', async (req, res) => {
    const c = await pieceCtx(req, 'comment')
    const e = events.get(param(req, 'eventId'))
    if (!e || e.pieceId !== c.piece.id || e.kind !== 'comment') throw notFound('Unknown comment')
    if (e.userId !== c.actor.id && c.role !== 'owner') throw httpError(403, 'Only its writer can remove a comment')
    events.removeComment(e.id)
    c.changed()
    res.status(204).end()
  })

  // ── posts ──

  r.put('/pieces/:id/links', async (req, res) => {
    const c = await pieceCtx(req, 'post')
    const { links } = LinksBody.parse(req.body)
    const platforms = c.config.channels.find((ch) => ch.id === c.piece.channelId)?.platforms ?? []
    const checked = Object.fromEntries(
      Object.entries(links).map(([platform, url]) => {
        if (!platforms.includes(platform)) throw httpError(400, `This channel doesn't post on ${platform}`)
        return [platform, url.trim() ? checkPostLink(platform, url) : '']
      }),
    )
    const { live, total } = posts.setLinks(c.piece.id, checked, c.actor.id)
    const liveStage = c.config.stages.find((s) => s.kind === 'live')
    const here = c.config.stages.find((s) => s.id === c.piece.stageId)
    if (liveStage && here?.kind === 'post' && total > 0 && live === total)
      pieces.move(c.piece.id, liveStage.id, c.actor.id)
    c.changed()
    res.json({ live, total })
  })

  r.post('/pieces/:id/posts/:postId/numbers', async (req, res) => {
    const c = await pieceCtx(req, 'numbers')
    const post = posts.forPiece(c.piece.id).find((p) => p.id === param(req, 'postId'))
    if (!post) throw notFound('Unknown post')
    if (post.state !== 'live') throw httpError(409, "This post isn't live yet")
    const { source, ...numbers } = NumbersBody.parse(req.body)
    posts.setNumbers(post.id, numbers, c.actor.agent ? (source ?? 'agent') : 'manual')
    c.changed()
    res.status(201).json(posts.numbers([post.id]))
  })

  // ── inbox ──

  r.get('/inbox', async (req, res) => {
    const c = await ctx(req, 'read')
    const all = posts.forStudio(c.ws.name)
    const list = pieces
      .list(c.ws.name)
      .filter((p) => seesChannel(c.channels, p.channelId))
      .map((p) => summarize(p, c.config, all))
    // ?done=1: what you cleared in the last 30 days (the Done tab), instead of what waits.
    if (req.query.done === '1') {
      const since = Date.now() - 30 * 86_400_000
      res.json(inbox([], c.role, notes.recentlyDone(c.actor.id, c.ws.name, since), c.config.stages))
      return
    }
    res.json(inbox(list, c.role, notes.open(c.actor.id, c.ws.name), c.config.stages))
  })

  r.post('/inbox/:noteId/done', async (req, res) => {
    const c = await ctx(req, 'read')
    if (!notes.done(param(req, 'noteId'), c.actor.id)) throw notFound('Unknown item')
    c.changed()
    res.status(204).end()
  })

  return r
}
