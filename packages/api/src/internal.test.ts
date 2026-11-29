import { mkdir, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { openDatabase, StudioStore, UserStore } from '@kovar/db'
import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { internalApp } from './internal.js'
import { diskStorage } from './studio/file-storage.js'
import { serve } from './test/serve.js'

const auth = { Authorization: 'Bearer secret-token' }

/** Two users, a studio "prod", and the internal app over them. */
async function setUp() {
  const root = await mkdtemp(path.join(tmpdir(), 'internal-'))
  await mkdir(path.join(root, 'prod'))
  const db = openDatabase(':memory:')
  const users = new UserStore(db)
  users.create('u1', 'h1', { name: 'Alice', role: 'owner' })
  users.create('u2', 'h2', { name: 'Bob' })
  const studios = new StudioStore(db)
  studios.create('prod', 'Prod', 'u1')
  studios.addSeries('prod', { key: 'VID', name: 'Videos' })
  const files = { storage: diskStorage(path.join(root, '..', `${path.basename(root)}-media`)), maxUpload: 1000 }
  return { app: await serve(internalApp('secret-token', db, { workspacesRoot: root, files })), studios }
}

describe('internal app (the AI tools)', () => {
  it('refuses requests without the right token', async () => {
    const { app } = await setUp()
    const status = async (header?: string) =>
      (
        await (header
          ? request(app).get('/internal/users').set('Authorization', header)
          : request(app).get('/internal/users'))
      ).status
    expect(await status()).toBe(401)
    expect(await status('Bearer nope')).toBe(401)
    expect(await status('secret-token')).toBe(401)
    expect(await status('Bearer secret-token')).toBe(200)
    expect((await request(app).get('/internal/nope').set(auth)).status).toBe(404)
  })

  it('reads users, and cannot change them', async () => {
    const { app } = await setUp()
    expect((await request(app).get('/internal/users').set(auth).expect(200)).body).toEqual([
      { id: 'u1', name: 'Alice', role: 'owner' },
      { id: 'u2', name: 'Bob', role: 'member' },
    ])
    expect((await request(app).put('/internal/users/u2').set(auth).send({})).status).toBe(404)
  })

  it('works in any studio as the agent "ai": writes pieces, never approves', async () => {
    const { app, studios } = await setUp()
    const series = studios.series('prod')[0]?.id ?? ''
    const made = await request(app)
      .post('/internal/ws/prod/studio/pieces')
      .set(auth)
      .send({ seriesId: series, title: 'Hook ideas' })
    expect(made.status).toBe(201)
    const me = await request(app).get('/internal/ws/prod/studio/').set(auth)
    expect(me.body.me).toMatchObject({ userId: 'ai', role: 'agent' })
    const approve = await request(app)
      .post(`/internal/ws/prod/studio/pieces/${String(made.body.id)}/approve`)
      .set(auth)
    expect(approve.status).toBe(403)
  })
})
