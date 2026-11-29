import { mkdir, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { ChatSessionStore, openDatabase } from '@kovar/db'
import express from 'express'
import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { chatRoutes } from './chat-routes.js'
import { errorHandler } from './middleware/error-handler.js'
import { eventFilterOf, opencodeGate } from './opencode-gate.js'
import { serve } from './test/serve.js'

/** The person a test request comes from (a header stands in for the signed-in session). */
const personOf = (req: express.Request) => req.get('x-person') || undefined

function setUp() {
  const chats = new ChatSessionStore(openDatabase(':memory:'))
  chats.claim('ana-1', 'ana', 'Production')
  chats.claim('ben-1', 'ben', 'Production')
  const app = express()
  app.use(opencodeGate(chats, personOf))
  // What the AI server would answer; for the event stream, which sessions this person may see.
  app.use((req, res) => {
    const visible = eventFilterOf(req)
    res.json({ forwarded: req.path, sees: visible ? ['ana-1', 'ben-1', 'job-run'].filter(visible) : null })
  })
  app.use(errorHandler)
  return { chats, app }
}

describe('opencode gate', () => {
  it("lets each person reach only their own sessions, and the workspace's job runs", async () => {
    const srv = await serve(setUp().app)
    const status = async (method: 'get' | 'post' | 'delete', url: string) =>
      (await request(srv)[method](url).set('x-person', 'ana')).status
    expect({
      own: await status('get', '/api/session/ana-1/message'),
      ownPrompt: await status('post', '/api/session/ana-1/prompt'),
      // Ben's conversation doesn't exist for Ana, whatever she does with it.
      bens: await status('get', '/api/session/ben-1/message'),
      bensPrompt: await status('post', '/api/session/ben-1/prompt'),
      bensInfo: await status('get', '/api/session/ben-1'),
      // A job's run is the workspace's: open to all.
      jobRun: await status('get', '/api/session/job-run/message'),
      // Deleting goes through kovar, never straight to the AI server.
      deleteOwn: await status('delete', '/api/session/ana-1'),
    }).toEqual({
      own: 200,
      ownPrompt: 200,
      bens: 404,
      bensPrompt: 404,
      bensInfo: 404,
      jobRun: 200,
      deleteOwn: 403,
    })
  })

  it('shows each person the live events of their own sessions only', async () => {
    const srv = await serve(setUp().app)
    expect((await request(srv).get('/api/event').set('x-person', 'ana').expect(200)).body.sees).toEqual([
      'ana-1',
      'job-run',
    ])
    expect((await request(srv).get('/api/event').set('x-person', 'ben').expect(200)).body.sees).toEqual([
      'ben-1',
      'job-run',
    ])
  })

  it('refuses listing all sessions, the rest of the API, and anyone not signed in', async () => {
    const srv = await serve(setUp().app)
    const as = async (method: 'get' | 'post', url: string, person?: string) => {
      const r = request(srv)[method](url)
      return (await (person ? r.set('x-person', person) : r)).status
    }
    expect([
      await as('get', '/api/session', 'ana'),
      await as('post', '/api/session', 'ana'),
      await as('get', '/api/permission/request', 'ana'),
      await as('get', '/api/model', 'ana'),
      await as('get', '/api/model'),
    ]).toEqual([403, 403, 403, 200, 401])
  })
})

describe('chat routes', () => {
  it("records a new chat as its creator's and lists each person's own", async () => {
    const { chats } = setUp()
    const created: string[] = []
    const ai = {
      createSession: async () => {
        const id = `s${created.length + 1}`
        created.push(id)
        return id
      },
      deleted: [] as string[],
      deleteSession: async (id: string) => {
        ai.deleted.push(id)
      },
      listSessions: async () => [
        { id: 'ana-1', title: 'Ana', updated: 2 },
        { id: 'ben-1', title: 'Ben', updated: 1 },
        { id: 's1', title: 'Plan the week', updated: 3 },
        { id: 's2', title: null, updated: 4 },
      ],
    }
    const app = express()
    const root = await mkdtemp(path.join(tmpdir(), 'chat-'))
    await mkdir(path.join(root, 'Production'))
    app.set('workspacesRoot', root)
    app.use('/ws/:ws/chat', chatRoutes(ai, chats, personOf))
    app.use(errorHandler)
    const srv = await serve(app)
    const { id } = (await request(srv).post('/ws/Production/chat/session').set('x-person', 'ana').expect(201)).body
    expect(chats.ownerOf(id)).toBe('ana')
    // An untitled one (s2) was opened but never used: not listed.
    await request(srv).post('/ws/Production/chat/session').set('x-person', 'ana').expect(201)
    const mine = (await request(srv).get('/ws/Production/chat/sessions').set('x-person', 'ana').expect(200)).body
    expect(mine.map((s: { id: string }) => s.id)).toEqual(['ana-1', 's1'])
    const bens = (await request(srv).get('/ws/Production/chat/sessions').set('x-person', 'ben').expect(200)).body
    expect(bens.map((s: { id: string }) => s.id)).toEqual(['ben-1'])
    // Ana deletes her own; Ben's and a job's run are not hers to delete.
    const del = async (sid: string, person: string) =>
      (await request(srv).delete(`/ws/Production/chat/sessions/${sid}`).set('x-person', person)).status
    expect([await del('ben-1', 'ana'), await del('job-run', 'ana'), await del('ana-1', 'ana')]).toEqual([404, 404, 204])
    expect(ai.deleted).toEqual(['ana-1'])
    expect(chats.ownerOf('ana-1')).toBeUndefined()
  })
})
