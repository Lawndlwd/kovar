import { mkdir, mkdtemp } from 'node:fs/promises'
import type { Server } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { ContactStore, openDatabase, StudioStore, UserStore } from '@kovar/db'
import express from 'express'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'

import type { OutgoingMail } from '../mail/mailer.js'
import { createOutbox } from '../mail/outbox.js'
import type { TemplateDrafter } from '../mail/template-draft.js'
import { unsubscribeRoutes } from '../mail/unsubscribe-routes.js'
import { errorHandler } from '../middleware/error-handler.js'
import { serve } from '../test/serve.js'
import { studioActor } from './agent-actor.js'
import type { Actor } from './context.js'
import { diskStorage } from './file-storage.js'
import { studioRoutes } from './routes.js'

const ACTORS: Record<string, Actor> = {
  sam: { id: 'sam', name: 'Sam', role: 'owner' },
  rita: { id: 'rita', name: 'Rita', role: 'member' },
  bot: { id: 'claude-code', name: 'Claude Code', role: 'member', agent: { studioId: 'prod' } },
}

let srv: Server
let db: ReturnType<typeof openDatabase>
let sent: OutgoingMail[]
let briefs: string[]

/** Waits until the background sending is done. */
const settle = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 30)
  })

beforeEach(async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'outreach-'))
  await mkdir(path.join(root, 'prod'))
  db = openDatabase(':memory:')
  const users = new UserStore(db)
  for (const a of Object.values(ACTORS)) users.create(a.id, a.id, { name: a.name, role: a.role })
  sent = []
  briefs = []
  const outbox = createOutbox({
    db,
    mailer: {
      configured: () => true,
      orgName: () => 'Acme Studio',
      deliver: async (m) => {
        if (m.to.startsWith('bounce')) throw new Error('Mailbox unavailable')
        sent.push(m)
      },
    },
    origin: 'https://kovar.example.com',
    dailyLimit: 3,
    wait: async () => {},
  })
  const drafter: TemplateDrafter = async (_dir, brief) => {
    briefs.push(brief)
    return { subject: 'See you soon, {{first_name}}', body: 'Hi {{first_name}},\n\nThanks!' }
  }
  const app = express()
  srv = await serve(app)
  app.set('workspacesRoot', root)
  const storage = diskStorage(path.join(root, '..', `${path.basename(root)}-media`))
  app.use(
    '/ws/:ws/studio',
    studioRoutes(
      db,
      studioActor(db, (req) => ACTORS[req.header('x-as') ?? '']),
      { storage, maxUpload: 1000 },
      {
        outbox,
        drafter,
      },
    ),
  )
  app.use('/unsubscribe', unsubscribeRoutes(db))
  app.use(errorHandler)
  await as('sam').post('/', { name: 'Prod' }).expect(201)
  new StudioStore(db).setMember('prod', 'rita', 'reviewer')
})

const as = (who: string) => ({
  get: (url: string) => request(srv).get(`/ws/prod/studio${url}`).set('x-as', who),
  post: (url: string, body: object = {}) => request(srv).post(`/ws/prod/studio${url}`).set('x-as', who).send(body),
  put: (url: string, body: object) => request(srv).put(`/ws/prod/studio${url}`).set('x-as', who).send(body),
  del: (url: string) => request(srv).delete(`/ws/prod/studio${url}`).set('x-as', who),
})
const sam = as('sam')

type Contact = { id: string; email: string; unsubscribedAt: number | null }
type Send = { email: string; status: string; error: string | null }

async function contact(email: string, name = ''): Promise<Contact> {
  return (await sam.post('/contacts', { email, name }).expect(201)).body as Contact
}

describe('a studio’s contacts and templates', () => {
  it('are for those who run the studio: not reviewers, not agents', async () => {
    const statuses = [
      (await as('rita').get('/contacts')).status,
      (await as('bot').post('/contacts', { email: 'a@example.com' })).status,
      (await as('rita').get('/email-templates')).status,
      (await as('rita').post('/emails', { templateId: 'x', contactIds: ['y'] })).status,
    ]
    expect(statuses).toEqual([403, 403, 403, 403])
  })

  it('keep one contact per address, import a list and change details', async () => {
    const ana = await contact('ana@example.com', 'Ana Ruiz')
    await sam.post('/contacts', { email: 'ANA@example.com' }).expect(409)
    const imported = await sam
      .post('/contacts/import', { contacts: [{ email: 'bo@example.com' }, { email: 'ana@example.com' }] })
      .expect(200)
    expect(imported.body).toEqual({ added: 1, skipped: 1 })
    await sam.put(`/contacts/${ana.id}`, { company: 'Acme', tags: ['guest'] }).expect(200)
    const list = (await sam.get('/contacts').expect(200)).body as Array<{ email: string; company: string }>
    expect(list.map((c) => [c.email, c.company])).toEqual([
      ['ana@example.com', 'Acme'],
      ['bo@example.com', ''],
    ])
    await sam.del(`/contacts/${ana.id}`).expect(204)
    await sam.del(`/contacts/${ana.id}`).expect(404)
  })

  it('preview a template for a sample contact, and draft one with the AI', async () => {
    const preview = await sam
      .post('/email-templates/preview', { subject: 'Hi {{first_name}}', body: 'From {{org}}, {{sender}}' })
      .expect(200)
    expect(preview.body).toMatchObject({ subject: 'Hi Sam' })
    expect(String(preview.body.text)).toContain('From Acme Studio, Sam')
    expect(String(preview.body.html)).toContain('Unsubscribe')
    const draft = await sam.post('/email-templates/draft', { brief: 'thank a guest' }).expect(200)
    expect(draft.body).toEqual({ subject: 'See you soon, {{first_name}}', body: 'Hi {{first_name}},\n\nThanks!' })
    expect(briefs).toEqual(['thank a guest'])
  })
})

describe('sending a template', () => {
  it('writes it for each contact with their unsubscribe link, skips the unsubscribed and records failures', async () => {
    const ana = await contact('ana@example.com', 'Ana Ruiz')
    const gone = await contact('gone@example.com')
    const bounce = await contact('bounce@example.com')
    const template = (
      await sam
        .post('/email-templates', { name: 'Thanks', subject: 'Thanks {{first_name}}', body: 'Hi {{name}}\n\n{{link}}' })
        .expect(201)
    ).body as { id: string }
    const token = new ContactStore(db).get(gone.id)?.token ?? ''
    await request(srv).post(`/unsubscribe/${token}`).expect(200)

    const batch = await sam
      .post('/emails', {
        templateId: template.id,
        contactIds: [ana.id, gone.id, bounce.id],
        link: 'https://example.com/ep1',
      })
      .expect(202)
    expect((batch.body as Send[]).map((s) => s.status)).toEqual(['queued', 'skipped', 'queued'])
    await settle()

    expect(sent).toHaveLength(1)
    const [mail] = sent
    expect(mail).toMatchObject({ to: 'ana@example.com', subject: 'Thanks Ana' })
    expect(mail?.text).toContain('Hi Ana Ruiz')
    expect(mail?.html).toContain('https://example.com/ep1')
    const anaToken = new ContactStore(db).get(ana.id)?.token ?? ''
    expect(mail?.headers?.['List-Unsubscribe']).toBe(`<https://kovar.example.com/kovar/api/unsubscribe/${anaToken}>`)
    expect(mail?.headers?.['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click')

    const history = (await sam.get('/emails').expect(200)).body as { left: number; sends: Send[] }
    expect(history.sends.map((s) => [s.email, s.status])).toEqual([
      ['ana@example.com', 'sent'],
      ['gone@example.com', 'skipped'],
      ['bounce@example.com', 'failed'],
    ])
    expect(history.sends[2]?.error).toBe('Mailbox unavailable')
    // Sent and failed attempts both count toward the day's limit; skipped ones don't.
    expect(history.left).toBe(1)
  })

  it('refuses more than the studio may send today', async () => {
    const ids = await Promise.all(['a', 'b', 'c', 'd'].map(async (n) => (await contact(`${n}@example.com`)).id))
    const template = (await sam.post('/email-templates', { name: 'T', subject: 'S', body: 'B' }).expect(201)).body as {
      id: string
    }
    const refused = await sam.post('/emails', { templateId: template.id, contactIds: ids }).expect(429)
    expect(String(refused.body.error)).toContain('3 more today')
    await sam.post('/emails', { templateId: template.id, contactIds: ids.slice(0, 3) }).expect(202)
  })
})

describe('the unsubscribe page', () => {
  it('asks first, unsubscribes on the button, and knows nothing of a wrong link', async () => {
    const ana = await contact('ana@example.com')
    const token = new ContactStore(db).get(ana.id)?.token ?? ''
    const ask = await request(srv).get(`/unsubscribe/${token}`).expect(200)
    expect(ask.text).toContain('<form method="post">')
    expect(new ContactStore(db).get(ana.id)?.unsubscribedAt).toBeNull()
    const done = await request(srv).post(`/unsubscribe/${token}`).expect(200)
    expect(done.text).toContain('won’t email ana@example.com again')
    expect(new ContactStore(db).get(ana.id)?.unsubscribedAt).not.toBeNull()
    await request(srv).get('/unsubscribe/not-a-real-token-at-all').expect(404)
  })
})
