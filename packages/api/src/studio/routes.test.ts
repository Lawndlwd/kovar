import { mkdir, mkdtemp } from 'node:fs/promises'
import type { Server } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { openDatabase, StudioStore, UserStore } from '@kovar/db'
import express from 'express'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'

import { errorHandler } from '../middleware/error-handler.js'
import { serve } from '../test/serve.js'
import { studioActor } from './agent-actor.js'
import type { Actor } from './context.js'
import { diskStorage } from './file-storage.js'
import { studioRoutes } from './routes.js'

const ACTORS: Record<string, Actor> = {
  sam: { id: 'sam', name: 'Sam', role: 'owner' },
  rita: { id: 'rita', name: 'Rita', role: 'member' },
  nora: { id: 'nora', name: 'Nora', role: 'member' },
  bot: { id: 'claude-code', name: 'Claude Code · Mac', role: 'member', agent: { studioId: 'prod' } },
  stranger: { id: 'x-bot', name: 'Other', role: 'member', agent: { studioId: 'other' } },
}

/** Tests pick who calls with an `x-as` header. */
const actorFromHeader = (req: express.Request) => ACTORS[req.header('x-as') ?? '']

let app: express.Express
let appSrv: Server
let db: ReturnType<typeof openDatabase>

beforeEach(async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'studio-'))
  await mkdir(path.join(root, 'prod'))
  db = openDatabase(':memory:')
  const users = new UserStore(db)
  for (const a of Object.values(ACTORS)) users.create(a.id, a.id, { name: a.name, role: a.role })
  app = express()
  appSrv = await serve(app)
  app.set('workspacesRoot', root)
  const storage = diskStorage(path.join(root, '..', `${path.basename(root)}-media`))
  app.use('/ws/:ws/studio', studioRoutes(db, studioActor(db, actorFromHeader), { storage, maxUpload: 1000 }))
  app.use(errorHandler)
})

const as = (who: string) => ({
  get: (url: string) => request(appSrv).get(`/ws/prod/studio${url}`).set('x-as', who),
  post: (url: string, body: object = {}) => request(appSrv).post(`/ws/prod/studio${url}`).set('x-as', who).send(body),
  put: (url: string, body: object) => request(appSrv).put(`/ws/prod/studio${url}`).set('x-as', who).send(body),
  patch: (url: string, body: object) => request(appSrv).patch(`/ws/prod/studio${url}`).set('x-as', who).send(body),
})
const sam = as('sam')
const rita = as('rita')

type Stage = { id: string; name: string }
type Brief = {
  pieces: Array<{ id: string; key: string; approval: string; numberLabel: string | null; stageId: string }>
}

/** A studio with an English channel (CASE #n, YouTube) and a BIX series, Rita as its reviewer, one piece. */
async function setUp() {
  await sam.post('/', { name: 'Prod' }).expect(201)
  const en = (
    await sam.post('/channels', { name: 'English', counter: 'CASE #{n}', platforms: ['youtube'] }).expect(201)
  ).body as { id: string }
  await sam.post('/series', { key: 'BIX', name: 'BIX', channelId: en.id }).expect(201)
  new StudioStore(db).setMember('prod', 'rita', 'reviewer')
  const config = (await sam.get('/').expect(200)).body as { stages: Stage[]; series: Array<{ id: string }> }
  const stage = (name: string) => config.stages.find((s) => s.name === name)?.id ?? ''
  const series = config.series[0]?.id ?? ''
  const piece = (await sam.post('/pieces', { seriesId: series, title: 'Free AI editor' }).expect(201)).body as {
    id: string
    key: string
  }
  return { en, stage, series, piece }
}

const inboxKinds = async (who: ReturnType<typeof as>) =>
  ((await who.get('/inbox').expect(200)).body as Array<{ kind: string }>).map((i) => i.kind)

describe('starting a studio', () => {
  it('is for kovar owners and admins, once per workspace', async () => {
    await rita.post('/', { name: 'Prod' }).expect(403)
    await sam.get('/').expect(404)
    await sam.post('/', { name: 'Prod' }).expect(201)
    await sam.post('/', { name: 'Again' }).expect(409)
    const res = await sam.get('/').expect(200)
    expect(res.body.stages).toHaveLength(6)
    expect(res.body.me).toMatchObject({ userId: 'sam', role: 'owner' })
    expect(res.body.members.map((m: { handle: string }) => m.handle)).toEqual(['sam'])
  })

  it('keeps people who are not members out', async () => {
    await sam.post('/', { name: 'Prod' }).expect(201)
    expect((await rita.get('/')).status).toBe(403)
    expect((await request(appSrv).get('/ws/prod/studio/')).status).toBe(401)
  })
})

describe('a piece', () => {
  it('goes through review: the reviewer is asked, sends it back, the maker is told, a new version shows', async () => {
    const { stage, piece } = await setUp()
    expect(piece.key).toBe('BIX-1')
    await rita.post('/pieces', { seriesId: 'x', title: 'Nope' }).expect(403)
    await sam.post(`/pieces/${piece.id}/move`, { stageId: stage('Script') }).expect(200)
    expect(await inboxKinds(rita)).toEqual(['approve'])

    await rita.post(`/pieces/${piece.id}/send-back`, { note: '' }).expect(400)
    await rita.post(`/pieces/${piece.id}/send-back`, { note: 'Hook is slow' }).expect(200)
    expect(await inboxKinds(sam)).toEqual(['sent-back'])

    const detail = (await sam.get(`/pieces/${piece.id}`).expect(200)).body as {
      pages: Array<{ id: string; version: number }>
    }
    const brief = detail.pages[0]
    if (!brief) throw new Error('no page')
    // The clock may not move between the send-back and this save: wait a tick so it reads as newer.
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 5)
    })
    await sam
      .put(`/pieces/${piece.id}/pages/${brief.id}`, { body: 'Faster hook', baseVersion: brief.version })
      .expect(200)
    expect(await inboxKinds(rita)).toEqual(['new-version'])

    const approved = (await rita.post(`/pieces/${piece.id}/approve`).expect(200)).body as Brief['pieces'][number]
    expect(approved).toMatchObject({ stageId: stage('Production'), numberLabel: 'CASE #1', approval: 'none' })
  })

  it("refuses a page save over someone else's newer version, and sends back the page as it is", async () => {
    const { piece } = await setUp()
    const detail = (await sam.get(`/pieces/${piece.id}`).expect(200)).body as {
      pages: Array<{ id: string; version: number }>
    }
    const brief = detail.pages[0]
    if (!brief) throw new Error('no page')
    await sam.put(`/pieces/${piece.id}/pages/${brief.id}`, { body: 'mine', baseVersion: brief.version }).expect(200)
    const res = await sam
      .put(`/pieces/${piece.id}/pages/${brief.id}`, { body: 'stale', baseVersion: brief.version })
      .expect(409)
    expect(res.body.current).toMatchObject({ body: 'mine', version: brief.version + 1 })
  })

  it('tells a mentioned member once, not the writer, not an agent', async () => {
    const { piece } = await setUp()
    const detail = (await sam.get(`/pieces/${piece.id}`).expect(200)).body as {
      pages: Array<{ id: string; version: number }>
    }
    const brief = detail.pages[0]
    if (!brief) throw new Error('no page')
    const text = 'Sources ok? @rita and @sam, @ai draft the hook'
    const saved = (
      await sam.put(`/pieces/${piece.id}/pages/${brief.id}`, { body: text, baseVersion: brief.version }).expect(200)
    ).body as { version: number }
    await sam.put(`/pieces/${piece.id}/pages/${brief.id}`, { body: `${text}.`, baseVersion: saved.version }).expect(200)
    const items = (await rita.get('/inbox').expect(200)).body as Array<{ kind: string; text: string }>
    expect(items).toEqual([expect.objectContaining({ kind: 'mention', text: expect.stringContaining('Sources ok?') })])
    expect(await inboxKinds(sam)).toEqual([])
  })

  it('goes live once every platform has its link', async () => {
    const { stage, piece } = await setUp()
    await sam.post(`/pieces/${piece.id}/move`, { stageId: stage('To post') }).expect(200)
    expect(await inboxKinds(sam)).toEqual(['post'])
    await sam.put(`/pieces/${piece.id}/links`, { links: { tiktok: 'https://tiktok.com/x' } }).expect(400)
    await sam.put(`/pieces/${piece.id}/links`, { links: { youtube: 'https://evil.com/x' } }).expect(400)
    const res = await sam
      .put(`/pieces/${piece.id}/links`, { links: { youtube: 'https://youtube.com/shorts/abc' } })
      .expect(200)
    expect(res.body).toEqual({ live: 1, total: 1 })
    const list = (await sam.get('/pieces').expect(200)).body as Brief['pieces']
    expect(list[0]?.stageId).toBe(stage('Live'))
    expect(await inboxKinds(sam)).toEqual([])
  })

  it('stays hidden from members of other channels', async () => {
    const { piece } = await setUp()
    const fr = (await sam.post('/channels', { name: 'French', platforms: ['tiktok'] }).expect(201)).body as {
      id: string
    }
    new StudioStore(db).setMember('prod', 'nora', 'producer', [fr.id])
    const nora = as('nora')
    expect((await nora.get('/pieces').expect(200)).body).toEqual([])
    const hidden = await nora.get(`/pieces/${piece.id}`).expect(403)
    expect(hidden.body).toMatchObject({ error: 'This piece is in the English channel' })
    await nora.post(`/pieces/${piece.id}/comments`, { text: 'hi' }).expect(404)
    expect((await nora.post(`/pieces/${piece.id}/ask-access`).expect(200)).body).toEqual({ asked: ['Sam'] })
    expect(await inboxKinds(sam)).toContain('access')
    await sam.post(`/pieces/${piece.id}/ask-access`).expect(409)
    expect(((await nora.get('/').expect(200)).body.channels as Array<{ name: string }>).map((c) => c.name)).toEqual([
      'French',
    ])
  })
})

describe('settings', () => {
  it("keep each channel's context, for the team and the AI", async () => {
    const { en } = await setUp()
    const context = {
      name: 'English',
      counter: 'CASE #{n}',
      platforms: ['youtube'],
      about: 'True crime explained in 60 seconds',
      audience: 'Curious 18–34',
      language: 'English',
      voice: 'Calm, factual',
      pillars: ['Cold cases', 'Heists'],
    }
    await sam.put(`/channels/${en.id}`, context).expect(200)
    await sam
      .put(`/channels/${en.id}`, { ...context, pillars: Array.from({ length: 9 }, (_, i) => `p${i}`) })
      .expect(400)
    const bot = as('bot')
    const seen = (await bot.get('/').expect(200)).body as { channels: Array<Record<string, unknown>> }
    expect(seen.channels[0]).toMatchObject({ about: context.about, pillars: context.pillars, voice: context.voice })
  })

  it('refuse a second series with the same key and a pipeline without an idea stage', async () => {
    const { stage } = await setUp()
    await sam.post('/series', { key: 'BIX', name: 'Other' }).expect(409)
    await rita.post('/series', { key: 'NEW', name: 'New' }).expect(403)
    const res = await sam.put('/stages', [
      { id: stage('Script'), name: 'Script', kind: 'make' },
      { id: stage('Live'), name: 'Live', kind: 'live' },
    ])
    expect(res.status).toBe(400)
  })
})

describe('the library', () => {
  it('takes a file for a piece, serves it safely, and hides it with the piece', async () => {
    const { piece } = await setUp()
    await rita.post('/files', { name: 'x.png', size: 3 }).expect(403)
    await sam.post('/files', { name: 'huge.mp4', size: 5000 }).expect(413)
    const made = (
      await sam.post('/files', { name: '../logo.svg', mime: 'image/svg+xml', size: 3, pieceId: piece.id }).expect(201)
    ).body as { file: { id: string; name: string }; upload: { url: string } }
    expect(made.file.name).toBe('logo.svg')
    expect(made.upload.url).toBe(`/ws/prod/studio/files/${made.file.id}/content`)
    expect((await sam.get('/files').expect(200)).body.files).toEqual([])

    await request(appSrv)
      .put(made.upload.url)
      .set('x-as', 'sam')
      .set('content-type', 'image/svg+xml')
      .send(Buffer.from('<svg/>'))
      .expect(200)
    await request(appSrv).put(made.upload.url).set('x-as', 'sam').send(Buffer.from('again')).expect(409)

    const raw = await sam.get(`/files/${made.file.id}/raw`).expect(200)
    expect(raw.headers['content-disposition']).toMatch(/^attachment/)
    expect(raw.headers['content-security-policy']).toContain('sandbox')
    expect(raw.headers['x-content-type-options']).toBe('nosniff')

    // A PDF opens inline (a page can show it), without the sandbox that would stop the browser's viewer.
    const pdf = (
      await sam.post('/files', { name: 'brief.pdf', mime: 'application/pdf', size: 8, pieceId: piece.id }).expect(201)
    ).body as { file: { id: string }; upload: { url: string } }
    await request(appSrv)
      .put(pdf.upload.url)
      .set('x-as', 'sam')
      .set('content-type', 'application/pdf')
      .send(Buffer.from('%PDF-1.4'))
      .expect(200)
    const pdfRaw = await sam.get(`/files/${pdf.file.id}/raw`).expect(200)
    expect(pdfRaw.headers['content-disposition']).toMatch(/^inline/)
    expect(pdfRaw.headers['content-security-policy']).toBe("default-src 'none'; frame-ancestors 'self'")

    const detail = (await sam.get(`/pieces/${piece.id}`).expect(200)).body as { files: Array<{ size: number }> }
    expect(detail.files.map((f) => f.size).toSorted((a, b) => a - b)).toEqual([6, 8])

    // Where the bytes sit (the bucket key, the path on disk) never leaves the server.
    const renamed = await sam.patch(`/files/${pdf.file.id}`, { name: 'brief-v2.pdf' }).expect(200)
    const sent = [made.file, renamed.body, ...detail.files, ...(await sam.get('/files').expect(200)).body.files]
    expect(sent.length).toBeGreaterThan(3)
    for (const f of sent) expect(f).not.toHaveProperty('key')

    const fr = (await sam.post('/channels', { name: 'French', platforms: ['tiktok'] }).expect(201)).body as {
      id: string
    }
    new StudioStore(db).setMember('prod', 'nora', 'producer', [fr.id])
    expect((await as('nora').get('/files').expect(200)).body.files).toEqual([])
    await as('nora').get(`/files/${made.file.id}/raw`).expect(404)

    await request(appSrv).delete(`/ws/prod/studio/files/${made.file.id}`).set('x-as', 'sam').expect(204)
    await request(appSrv).delete(`/ws/prod/studio/files/${pdf.file.id}`).set('x-as', 'sam').expect(204)
    expect((await sam.get('/files').expect(200)).body.files).toEqual([])
  })

  it('refuses an upload bigger than the limit while it streams', async () => {
    await setUp()
    const made = (await sam.post('/files', { name: 'a.bin', size: 10 }).expect(201)).body as {
      upload: { url: string }
    }
    const res = await request(appSrv).put(made.upload.url).set('x-as', 'sam').send(Buffer.alloc(2000))
    expect(res.status).toBe(413)
  })
})

describe('sprints', () => {
  it('hold pieces, typed progress, and pass unfinished pieces to the next one', async () => {
    const { piece } = await setUp()
    const now = (
      await sam.post('/sprints', { name: '10k', starts: '2026-11-26', ends: '2026-12-26', target: 10000 }).expect(201)
    ).body as { id: string }
    const next = (await sam.post('/sprints', { name: 'Next', starts: '2026-12-27', ends: '2027-01-25' }).expect(201))
      .body as { id: string }
    await sam.patch(`/pieces/${piece.id}`, { sprintId: 'nope' }).expect(404)
    const series = ((await sam.get('/').expect(200)).body as { series: Array<{ id: string }> }).series[0]?.id
    await sam.post('/pieces', { seriesId: series, title: 'In no sprint', sprintId: 'nope' }).expect(404)
    const born = await sam
      .post('/pieces', { seriesId: series, title: 'Born in a sprint', sprintId: now.id })
      .expect(201)
    expect(born.body.sprintId).toBe(now.id)
    expect((await sam.patch(`/pieces/${piece.id}`, { sprintId: now.id }).expect(200)).body.sprintId).toBe(now.id)
    await sam.put(`/sprints/${now.id}/counts/2026-11-28`, { value: 640 }).expect(200)
    await sam.put(`/sprints/${now.id}/counts/2027-02-01`, { value: 1 }).expect(400)
    await rita.put(`/sprints/${now.id}/counts/2026-11-28`, { value: 1 }).expect(403)
    expect((await sam.post(`/sprints/${now.id}/move`, { to: next.id, pieceIds: [piece.id] })).body).toEqual({
      moved: 1,
    })
    const list = (await sam.get('/sprints').expect(200)).body as Array<{
      name: string
      counts: Array<{ value: number }>
    }>
    expect(list.map((s) => [s.name, s.counts.map((c) => c.value)])).toEqual([
      ['10k', [640]],
      ['Next', []],
    ])
    expect(((await sam.get('/pieces').expect(200)).body as Brief['pieces'])[0]).toMatchObject({ sprintId: next.id })
  })
})

describe('agents', () => {
  it('write pieces, pages and comments, record numbers, but never approve or change settings', async () => {
    const { stage, series, piece } = await setUp()
    const bot = as('bot')
    await as('stranger').get('/').expect(403)
    const made = (await bot.post('/pieces', { seriesId: series, title: 'Drafted by AI' }).expect(201)).body as {
      id: string
    }
    const detail = (await bot.get(`/pieces/${made.id}`).expect(200)).body as {
      pages: Array<{ id: string; version: number }>
    }
    const page = detail.pages[0]
    if (!page) throw new Error('no page')
    await bot.put(`/pieces/${made.id}/pages/${page.id}`, { body: 'Hook: …', baseVersion: page.version }).expect(200)
    await bot.post(`/pieces/${piece.id}/comments`, { text: 'Sources checked' }).expect(201)
    await sam.post(`/pieces/${piece.id}/move`, { stageId: stage('Script') }).expect(200)
    await bot.post(`/pieces/${piece.id}/approve`).expect(403)
    await bot.post('/series', { key: 'BOT', name: 'Bot' }).expect(403)
    await bot.post(`/pieces/${piece.id}/move`, { stageId: stage('To post') }).expect(403)
    await sam.post(`/pieces/${piece.id}/move`, { stageId: stage('To post') }).expect(200)
    await bot.put(`/pieces/${piece.id}/links`, { links: { youtube: 'https://youtube.com/shorts/x' } }).expect(403)
    await sam.put(`/pieces/${piece.id}/links`, { links: { youtube: 'https://youtube.com/shorts/x' } }).expect(200)

    db.prepare('UPDATE posts SET posted_at = ?').run(Date.now() - 80 * 3_600_000)
    const due = (await bot.get('/numbers/due').expect(200)).body as Array<{ postId: string; hours: number }>
    expect(due.map((d) => d.hours)).toEqual([24, 72])
    const postId = due[0]?.postId ?? ''
    // An agent names the tool it read them with; without one they read as "agent".
    await bot
      .post(`/pieces/${piece.id}/posts/${postId}/numbers`, { hours: 24, views: 1200, source: 'vidiq' })
      .expect(201)
    await sam
      .post(`/pieces/${piece.id}/posts/${postId}/numbers`, { hours: 72, views: 3000, source: 'vidiq' })
      .expect(201)
    const stats = (await sam.get('/stats').expect(200)).body as Array<{
      numbers: Array<{ hours: number; source: string }>
    }>
    expect(stats[0]?.numbers.map((n) => [n.hours, n.source])).toEqual([
      [24, 'vidiq'],
      [72, 'manual'],
    ])
    expect((await bot.get('/numbers/due').expect(200)).body).toEqual([])
    await bot.post(`/pieces/${piece.id}/posts/${postId}/numbers`, { hours: 24, views: 1300 }).expect(201)
    const again = (await sam.get('/stats').expect(200)).body as typeof stats
    expect(again[0]?.numbers.find((n) => n.hours === 24)?.source).toBe('agent')
  })

  it('find the mentions waiting for them, until they answer', async () => {
    const { piece } = await setUp()
    const bot = as('bot')
    await sam.post(`/pieces/${piece.id}/comments`, { text: '@claude-code cut a 30s version' }).expect(201)
    const waiting = (await bot.get('/mentions').expect(200)).body as Array<{ where: string; text: string }>
    expect(waiting).toEqual([expect.objectContaining({ where: 'a comment', text: '@claude-code cut a 30s version' })])
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 5)
    })
    await bot.post(`/pieces/${piece.id}/comments`, { text: 'Done: final-cut-30s.mp4' }).expect(201)
    expect((await bot.get('/mentions').expect(200)).body).toEqual([])
  })

  it('work with a key an owner made, shown once, until it is revoked', async () => {
    await setUp()
    await rita.post('/agents', { name: 'Mac', handle: 'claude-code' }).expect(403)
    await sam.post('/agents', { name: 'Mac', handle: 'sam' }).expect(409)
    const made = (await sam.post('/agents', { name: 'Claude Code · Mac', handle: 'claude-code' }).expect(201)).body as {
      key: { id: string }
      token: string
    }
    const withKey = () => request(appSrv).get('/ws/prod/studio/').set('authorization', `Bearer ${made.token}`)
    expect((await withKey().expect(200)).body.me).toMatchObject({ userId: 'claude-code', role: 'agent' })
    expect((await sam.get('/agents').expect(200)).body).toHaveLength(1)
    await request(appSrv).get('/ws/prod/studio/').set('authorization', 'Bearer kvr_wrong').expect(401)
    await request(appSrv).delete(`/ws/prod/studio/agents/${made.key.id}`).set('x-as', 'sam').expect(204)
    await withKey().expect(401)
  })
})

describe('members', () => {
  it('are picked from kovar users, given a role and channels, and removed', async () => {
    const { en } = await setUp()
    await rita.get('/people').expect(403)
    const people = (await sam.get('/people').expect(200)).body as Array<{
      id: string
      passkeys: string[]
      lastSeen: unknown
    }>
    expect(people.map((p) => p.id)).toContain('nora')
    expect(people.find((p) => p.id === 'nora')).toMatchObject({ passkeys: [], lastSeen: null })
    await sam.put('/members/sam', { role: 'viewer' }).expect(409)
    await sam.put('/members/nora', { role: 'producer', channels: ['nope'] }).expect(404)
    await sam.put('/members/nora', { role: 'producer', channels: [en.id] }).expect(204)
    expect((await as('nora').get('/').expect(200)).body.me).toMatchObject({ role: 'producer', channels: [en.id] })
    await request(appSrv).delete('/ws/prod/studio/members/nora').set('x-as', 'sam').expect(204)
    await as('nora').get('/').expect(403)
  })
})
