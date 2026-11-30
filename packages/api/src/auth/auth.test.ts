import { mkdirSync } from 'node:fs'
import { mkdtemp } from 'node:fs/promises'
import type { Server } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { openDatabase, StudioStore } from '@kovar/db'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createApp } from '../app.js'
import type { OutgoingMail } from '../mail/mailer.js'
import { PUBLIC_FILES } from '../public-files.js'
import { serve } from '../test/serve.js'
import { authConfig } from './config.js'
import { check } from './guard.js'
import { Auth } from './service.js'
import type { Webauthn } from './webauthn.js'

const HOST = 'kovar.test'
const ORIGIN = `https://${HOST}`

// A fake authenticator: a response "signs" the challenge by carrying it as clientDataJSON.
const fakeWebauthn: Webauthn = {
  registrationOptions: async (_user, _exclude, challenge) => ({
    challenge,
    rp: { name: 'kovar' },
    user: { id: 'u', name: 'owner', displayName: 'owner' },
    pubKeyCredParams: [],
  }),
  authenticationOptions: async (challenge) => ({ challenge }),
  verifyRegistration: async (r, challenge) =>
    r.response.clientDataJSON === challenge
      ? { id: r.id, publicKey: 'pk', counter: 0, transports: ['internal'] }
      : null,
  verifyAuthentication: async (r, challenge, cred) =>
    r.response.clientDataJSON === challenge && r.id === cred.id ? cred.counter + 1 : null,
}
const registration = (id: string, challenge: string) => ({
  response: { id, rawId: id, type: 'public-key', response: { clientDataJSON: challenge, attestationObject: 'x' } },
})
const assertion = (id: string, challenge: string) => ({
  response: {
    id,
    rawId: id,
    type: 'public-key',
    response: { clientDataJSON: challenge, authenticatorData: 'a', signature: 's' },
  },
})

let now: number
let dir: string
let auth: Auth
let app: ReturnType<typeof createApp>
let appSrv: Server
let alerts: ReturnType<typeof vi.fn<(title: string, message: string) => void>>
/** Emails the app sent, with the SMTP password it used. */
let outbox: Array<{ password: string; mail: OutgoingMail }>

beforeEach(async () => {
  now = 1_000_000
  dir = await mkdtemp(path.join(tmpdir(), 'kovar-auth-'))
  alerts = vi.fn<(title: string, message: string) => void>()
  const authDir = path.join(dir, 'auth')
  mkdirSync(authDir, { recursive: true })
  const db = openDatabase(path.join(authDir, 'kovar.db'))
  auth = new Auth(authConfig(ORIGIN, authDir), db, { webauthn: fakeWebauthn, alert: alerts, now: () => now })
  outbox = []
  app = createApp({
    workspacesRoot: dir,
    auth,
    mailTransport: async (s, mail) => {
      outbox.push({ password: s.password, mail })
    },
  })
  appSrv = await serve(app)
})

/** Cookies set by a response, as a Cookie header value. */
const setCookies = (res: request.Response): string[] => {
  const raw: unknown = res.headers['set-cookie']
  const list: unknown[] = Array.isArray(raw) ? raw : [raw]
  return list.filter((c): c is string => typeof c === 'string')
}
const cookiesOf = (res: request.Response) =>
  setCookies(res)
    .map((c) => c.split(';')[0] ?? '')
    .filter((c) => c !== '' && !c.endsWith('='))

const get = (url: string, cookies: string[] = []) => request(appSrv).get(url).set('Host', HOST).set('Cookie', cookies)
const post = (url: string, body: object = {}, cookies: string[] = []) =>
  request(appSrv).post(url).set('Host', HOST).set('Origin', ORIGIN).set('Cookie', cookies).send(body)

/** Set up with the setup code and one passkey; returns the session cookie. */
async function setUp(credId = 'cred-1'): Promise<{ session: string[]; recoveryCodes: string[] }> {
  const code = await auth.newSetupCode()
  const opts = await post('/kovar/api/auth/setup/options', { code })
  expect(opts.status).toBe(200)
  const verify = await post(
    '/kovar/api/auth/setup/verify',
    { ...registration(credId, opts.body.challenge), name: 'Laptop' },
    cookiesOf(opts),
  )
  expect(verify.status).toBe(201)
  return { session: cookiesOf(verify), recoveryCodes: verify.body.recoveryCodes }
}

async function signIn(credId = 'cred-1', cookies: string[] = []) {
  const opts = await post('/kovar/api/auth/login/options', {}, cookies)
  return post('/kovar/api/auth/login/verify', assertion(credId, opts.body.challenge), [...cookies, ...cookiesOf(opts)])
}

describe('the gate', () => {
  it('lets nothing through without a session', async () => {
    expect((await get('/kovar/api/workspaces')).status).toBe(401)
    expect((await get('/some/opencode/path')).status).toBe(401)
  })

  it('lets the icons, install manifest and link picture through without a session', async () => {
    // Browsers, home screens and link previews ask before anyone signs in (no web build here: 404, not 401).
    const statuses = await Promise.all(PUBLIC_FILES.map(async (f) => (await get(`/${f}`)).status))
    expect(statuses.filter((s) => s === 401)).toEqual([])
    expect((await get('/icon-512.png.map')).status).toBe(401)
  })

  it('lets an email’s unsubscribe link through without a session or Origin, and nothing near it', async () => {
    // A mail provider's one-click POST has no Origin and no session; an unknown token is 404, not 401.
    const token = 'x'.repeat(32)
    expect((await get(`/kovar/api/unsubscribe/${token}`)).status).toBe(404)
    expect((await request(appSrv).post(`/kovar/api/unsubscribe/${token}`).set('Host', HOST)).status).toBe(404)
    expect((await get('/kovar/api/unsubscribe/short')).status).toBe(401)
    expect((await get(`/kovar/api/unsubscribe/${token}/more`)).status).toBe(401)
  })

  it("hands out the replacement for opencode's service worker without a session", async () => {
    const res = await get('/sw.js')
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toContain('text/javascript')
  })

  it('sends a page visit to the sign-in page, and back afterwards', async () => {
    const res = await get('/w/notes/files?x=1')
    expect(res.status).toBe(302)
    expect(res.headers.location).toBe('/login?next=%2Fw%2Fnotes%2Ffiles%3Fx%3D1')
  })

  it('refuses another Host even with a valid session (DNS rebinding)', async () => {
    const { session } = await setUp()
    const res = await request(appSrv).get('/kovar/api/workspaces').set('Host', 'evil.test').set('Cookie', session)
    expect(res.status).toBe(421)
  })

  it('answers the container health check on any host', async () => {
    expect((await request(appSrv).get('/kovar/api/health').set('Host', 'localhost:3001')).body).toEqual({ ok: true })
  })

  it('refuses cross-site and cross-origin requests (CSRF)', async () => {
    const { session } = await setUp()
    expect((await get('/kovar/api/workspaces', session).set('Sec-Fetch-Site', 'cross-site')).status).toBe(403)
    const noOrigin = await request(appSrv)
      .post('/kovar/api/workspaces')
      .set('Host', HOST)
      .set('Cookie', session)
      .send({})
    expect(noOrigin.status).toBe(403)
    const otherOrigin = await post('/kovar/api/workspaces', { name: 'x' }, session).set('Origin', 'https://evil.test')
    expect(otherOrigin.status).toBe(403)
  })

  it('lets an agent key reach the studio routes only, without a session or Origin', async () => {
    const bearer = { Authorization: 'Bearer kvr_unknown', Host: HOST }
    // Past the gate, the studio route itself refuses an unknown key.
    expect((await request(appSrv).post('/kovar/api/ws/prod/studio/pieces').set(bearer).send({})).status).toBe(401)
    const elsewhere = await request(appSrv).get('/kovar/api/workspaces').set(bearer)
    expect(elsewhere.status).toBe(401)
    expect(elsewhere.body).toEqual({ error: 'Sign in required' })
    expect(
      (
        await request(appSrv)
          .get('/kovar/api/ws/prod/studio/')
          .set({ ...bearer, Host: 'evil.test' })
      ).status,
    ).toBe(421)
  })

  it('lets a link from elsewhere open a page', async () => {
    const res = await get('/w/notes')
      .set('Sec-Fetch-Site', 'cross-site')
      .set('Sec-Fetch-Mode', 'navigate')
      .set('Sec-Fetch-Dest', 'document')
    expect(res.status).toBe(302)
  })

  it('refuses WebSocket upgrades without a session or from another origin', async () => {
    const { session } = await setUp()
    const headers = { host: HOST, origin: ORIGIN, cookie: session.join('; ') }
    expect(await check(auth, { method: 'GET', url: '/pty', headers }, true)).toMatchObject({ ok: true })
    expect(await check(auth, { method: 'GET', url: '/pty', headers: { ...headers, cookie: '' } }, true)).toMatchObject({
      status: 401,
    })
    expect(
      await check(auth, { method: 'GET', url: '/pty', headers: { ...headers, origin: 'https://evil.test' } }, true),
    ).toMatchObject({ status: 403 })
    expect(
      await check(auth, { method: 'GET', url: '/pty', headers: { host: HOST, cookie: headers.cookie } }, true),
    ).toMatchObject({
      status: 403,
    })
  })

  it('sets strict browser security headers', async () => {
    const res = await get('/kovar/api/auth/status')
    expect(res.headers['strict-transport-security']).toContain('max-age=')
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN')
    expect(res.headers['referrer-policy']).toBe('no-referrer')
  })
})

describe('Cloudflare Access', () => {
  it('refuses every request without a valid Access token, even the sign-in API', async () => {
    const verifyAccess = vi.fn<(t: string | undefined) => Promise<boolean>>(async (t) => t === 'good')
    const cfDir = path.join(dir, 'cf')
    mkdirSync(cfDir, { recursive: true })
    const cfDb = openDatabase(path.join(cfDir, 'kovar.db'))
    auth = new Auth(authConfig(ORIGIN, cfDir), cfDb, { webauthn: fakeWebauthn, alert: alerts, verifyAccess })
    app = createApp({ workspacesRoot: dir, auth })
    appSrv = await serve(app)
    expect((await get('/kovar/api/auth/status')).status).toBe(403)
    expect((await get('/kovar/api/auth/status').set('Cf-Access-Jwt-Assertion', 'forged')).status).toBe(403)
    expect((await get('/kovar/api/auth/status').set('Cf-Access-Jwt-Assertion', 'good')).status).toBe(200)
  })
})

describe('setup', () => {
  it('needs the setup code from the server log', async () => {
    await auth.newSetupCode()
    const res = await post('/kovar/api/auth/setup/options', { code: 'AAAA-BBBB-CCCC-DDDD' })
    expect(res.status).toBe(401)
  })

  it('registers the first passkey, signs in and hands out recovery codes once', async () => {
    const { session, recoveryCodes } = await setUp()
    expect(recoveryCodes).toHaveLength(10)
    expect((await get('/kovar/api/auth/status', session)).body).toMatchObject({
      authenticated: true,
      setupRequired: false,
    })
    expect(alerts).toHaveBeenCalledWith('kovar set up', expect.any(String))
  })

  it('sets a __Host- session cookie the page scripts cannot read', async () => {
    const code = await auth.newSetupCode()
    const opts = await post('/kovar/api/auth/setup/options', { code })
    const res = await post('/kovar/api/auth/setup/verify', registration('c', opts.body.challenge), cookiesOf(opts))
    const set = setCookies(res).find((c) => c.startsWith('__Host-kovar-session='))
    expect(set).toMatch(/Path=\/; Secure; HttpOnly; SameSite=Strict/)
  })

  it('cannot run again once set up', async () => {
    const { session } = await setUp()
    const code = await auth.newSetupCode()
    expect(code).toBeNull()
    expect((await post('/kovar/api/auth/setup/options', { code: 'x' }, session)).status).toBe(409)
  })

  it('refuses a registration answered for another challenge', async () => {
    const code = await auth.newSetupCode()
    const opts = await post('/kovar/api/auth/setup/options', { code })
    const res = await post('/kovar/api/auth/setup/verify', registration('c', 'wrong'), cookiesOf(opts))
    expect(res.status).toBe(401)
    expect(await auth.store.hasCredentials()).toBe(false)
  })

  it('locks out after repeated wrong codes', async () => {
    await auth.newSetupCode()
    for (let i = 0; i < 5; i++) await post('/kovar/api/auth/setup/options', { code: 'nope' })
    const res = await post('/kovar/api/auth/setup/options', { code: 'nope' })
    expect(res.status).toBe(429)
    expect(res.headers['retry-after']).toBe('60')
    expect(alerts).toHaveBeenCalledWith('Sign-in locked', expect.any(String))
  })
})

describe('sign-in', () => {
  it('signs in with a registered passkey', async () => {
    await setUp()
    const res = await signIn()
    expect(res.status).toBe(200)
    expect((await get('/kovar/api/workspaces', cookiesOf(res))).status).toBe(200)
  })

  it('refuses an unknown passkey or a bad signature', async () => {
    await setUp()
    expect((await signIn('someone-else')).status).toBe(401)
    const opts = await post('/kovar/api/auth/login/options')
    expect((await post('/kovar/api/auth/login/verify', assertion('cred-1', 'forged'), cookiesOf(opts))).status).toBe(
      401,
    )
  })

  it('uses each challenge once', async () => {
    await setUp()
    const opts = await post('/kovar/api/auth/login/options')
    const body = assertion('cred-1', opts.body.challenge)
    expect((await post('/kovar/api/auth/login/verify', body, cookiesOf(opts))).status).toBe(200)
    expect((await post('/kovar/api/auth/login/verify', body, cookiesOf(opts))).status).toBe(400)
  })

  it('accepts each recovery code once', async () => {
    const { recoveryCodes } = await setUp()
    const code = recoveryCodes[0] ?? ''
    const first = await post('/kovar/api/auth/recovery', { code: code.toLowerCase() })
    expect(first.status).toBe(200)
    expect((await get('/kovar/api/workspaces', cookiesOf(first))).status).toBe(200)
    expect((await post('/kovar/api/auth/recovery', { code })).status).toBe(401)
  })

  it('ends a session on logout, after 12 h idle, and after 7 days', async () => {
    const { session } = await setUp()
    await post('/kovar/api/auth/logout', {}, session)
    expect((await get('/kovar/api/workspaces', session)).status).toBe(401)

    const idle = cookiesOf(await signIn())
    now += 13 * 3_600_000
    expect((await get('/kovar/api/workspaces', idle)).status).toBe(401)

    const old = cookiesOf(await signIn())
    for (let h = 0; h < 7 * 24; h += 6) {
      now += 6 * 3_600_000
      await get('/kovar/api/workspaces', old)
    }
    expect((await get('/kovar/api/workspaces', old)).status).toBe(401)
  })
})

describe('account security', () => {
  it('needs a fresh passkey check to add a passkey or new recovery codes', async () => {
    const { session } = await setUp()
    now += 11 * 60_000
    const stale = await post('/kovar/api/auth/recovery-codes', {}, session)
    expect(stale.status).toBe(403)
    expect(stale.body.stepUp).toBe(true)
    expect((await signIn('cred-1', session)).status).toBe(200)
    expect((await post('/kovar/api/auth/recovery-codes', {}, session)).status).toBe(200)

    const opts = await post('/kovar/api/auth/passkeys/options', {}, session)
    const added = await post(
      '/kovar/api/auth/passkeys/verify',
      { ...registration('cred-2', opts.body.challenge), name: 'Phone' },
      [...session, ...cookiesOf(opts)],
    )
    expect(added.status).toBe(201)
    expect(alerts).toHaveBeenCalledWith('Passkey added', expect.stringContaining('Phone'))
  })

  it("won't remove the last passkey", async () => {
    const { session } = await setUp()
    const res = await request(appSrv)
      .delete('/kovar/api/auth/passkeys/cred-1')
      .set('Host', HOST)
      .set('Origin', ORIGIN)
      .set('Cookie', session)
    expect(res.status).toBe(409)
  })

  it('signs out every other device', async () => {
    const { session } = await setUp()
    const other = cookiesOf(await signIn())
    const res = await post('/kovar/api/auth/sessions/revoke-others', {}, session)
    expect(res.body.revoked).toBe(1)
    expect((await get('/kovar/api/workspaces', other)).status).toBe(401)
    expect((await get('/kovar/api/workspaces', session)).status).toBe(200)
  })
})

/** Set up, with a studio for workspace Production owned by the first user; the owner's session. */
async function ownerWithStudio(): Promise<string[]> {
  const { session } = await setUp()
  const ownerId = auth.store.listUsers()[0]?.id ?? ''
  new StudioStore(auth.db).create('Production', 'Production', ownerId)
  return session
}

/** Someone accepts invite `code` with passkey `credId`. */
async function join(code: string, credId = 'cred-2') {
  const opts = await post('/kovar/api/auth/invite/options', { code })
  return post(
    '/kovar/api/auth/invite/verify',
    { ...registration(credId, opts.body.challenge), code, name: 'Dogu' },
    cookiesOf(opts),
  )
}

describe('invites', () => {
  it('puts an invited member straight into the studio they were invited to, with that role', async () => {
    const session = await ownerWithStudio()
    const made = await post(
      '/kovar/api/auth/invite',
      { role: 'member', workspace: 'Production', studioRole: 'reviewer' },
      session,
    )
    expect(made.body).toMatchObject({ role: 'member', workspace: 'Production', studioRole: 'reviewer' })
    const joined = await join(made.body.code)
    expect(joined.status).toBe(201)
    expect(joined.body.workspace).toBe('Production')
    expect(new StudioStore(auth.db).member('Production', joined.body.user.id)).toMatchObject({ role: 'reviewer' })
  })

  it('limits an invited member to the channels picked, and says which on the join page', async () => {
    const session = await ownerWithStudio()
    const studios = new StudioStore(auth.db)
    const ar = studios.addChannel('Production', { name: 'Arabic', dir: 'rtl', counter: null, platforms: ['tiktok'] })
    const bad = await post(
      '/kovar/api/auth/invite',
      { role: 'member', workspace: 'Production', studioRole: 'reviewer', channels: ['nope'] },
      session,
    )
    expect(bad.status).toBe(404)
    const made = await post(
      '/kovar/api/auth/invite',
      { role: 'member', workspace: 'Production', studioRole: 'reviewer', channels: [ar.id] },
      session,
    )
    expect(made.body.channels).toEqual([ar.id])
    expect((await post('/kovar/api/auth/invite/info', { code: made.body.code })).body.sees).toEqual(['Arabic'])
    const joined = await join(made.body.code)
    expect(studios.member('Production', joined.body.user.id)).toMatchObject({ role: 'reviewer', channels: [ar.id] })
  })

  it('asks which studio a member joins, and only offers real studios', async () => {
    const session = await ownerWithStudio()
    expect((await post('/kovar/api/auth/invite', { role: 'member' }, session)).status).toBe(400)
    expect((await post('/kovar/api/auth/invite', { role: 'member', workspace: 'Nowhere' }, session)).status).toBe(409)
  })

  it('emails the invite once Settings › Mail is filled in, and greets them by name on the join page', async () => {
    const session = await ownerWithStudio()
    const smtp = { host: 'smtp.tem.scaleway.com', port: 465, user: 'u', fromAddress: 'kovar@example.com' }
    const noMail = await post(
      '/kovar/api/auth/invite',
      { role: 'member', workspace: 'Production', email: 'a@example.com' },
      session,
    )
    expect(noMail.body).toMatchObject({ sent: false, sendError: expect.stringContaining('Settings › Mail') })
    const put = await request(appSrv)
      .put('/kovar/api/mail/smtp')
      .set('Host', HOST)
      .set('Origin', ORIGIN)
      .set('Cookie', session)
      .send({ ...smtp, password: 's3cret' })
    expect(put.status).toBe(204)
    const settings = await get('/kovar/api/mail', session)
    expect(settings.body.smtp).toEqual({ ...smtp, fromName: 'kovar', hasPassword: true })
    expect(JSON.stringify(settings.body)).not.toContain('s3cret')

    const made = await post(
      '/kovar/api/auth/invite',
      {
        role: 'member',
        workspace: 'Production',
        studioRole: 'viewer',
        email: 'dogu@example.com',
        name: 'Dogu',
        note: 'Welcome aboard!',
      },
      session,
    )
    expect(made.body).toMatchObject({ sent: true, email: 'dogu@example.com' })
    const mail = outbox.at(-1)
    expect(mail?.password).toBe('s3cret')
    expect(mail?.mail.to).toBe('dogu@example.com')
    expect(mail?.mail.text).toContain('Welcome aboard!')
    expect(mail?.mail.text).toContain(made.body.link)
    expect((await post('/kovar/api/auth/invite/info', { code: made.body.code })).body).toMatchObject({
      name: 'Dogu',
      workspace: 'Production',
      studioRole: 'viewer',
      note: 'Welcome aboard!',
    })
    expect((await post('/kovar/api/auth/invite/info', { code: made.body.code })).body.invitedBy).toEqual(
      expect.any(String),
    )
    expect((await get('/kovar/api/auth/invites', session)).body.map((i: { email: string }) => i.email)).toContain(
      'dogu@example.com',
    )

    // Sent again: a new link, and the old one stops working.
    const again = await post(`/kovar/api/auth/invites/${made.body.id}/resend`, {}, session)
    expect(again.body.code).not.toBe(made.body.code)
    expect((await post('/kovar/api/auth/invite/info', { code: made.body.code })).status).toBe(400)
    const joined = await join(again.body.code)
    expect(joined.body.user.name).toBe('Dogu')
    expect(auth.store.getUser(joined.body.user.id)?.email).toBe('dogu@example.com')
  })

  it('revokes an invite: its link stops working', async () => {
    const session = await ownerWithStudio()
    const made = await post('/kovar/api/auth/invite', { role: 'member', workspace: 'Production' }, session)
    await request(appSrv)
      .delete(`/kovar/api/auth/invites/${made.body.id}`)
      .set('Host', HOST)
      .set('Origin', ORIGIN)
      .set('Cookie', session)
      .expect(204)
    expect((await post('/kovar/api/auth/invite/info', { code: made.body.code })).status).toBe(400)
  })

  it('still invites an admin without a studio: they own every one', async () => {
    const session = await ownerWithStudio()
    const made = await post('/kovar/api/auth/invite', { role: 'admin' }, session)
    const joined = await join(made.body.code)
    expect(joined.status).toBe(201)
    expect(joined.body.user.role).toBe('admin')
    expect(joined.body.workspace).toBeUndefined()
  })
})

describe('AuthStore', () => {
  it('stores recovery codes as hashes, not plaintext', async () => {
    const { recoveryCodes } = await setUp()
    const dbContent = JSON.stringify(auth.db.prepare('SELECT hash FROM recovery_codes').all())
    for (const code of recoveryCodes) {
      expect(dbContent).not.toContain(code)
    }
  })
})

/** A request from an agent's terminal: no Origin, no cookie, its token when it has one. */
const agent = (method: 'get' | 'post' | 'patch', url: string, token?: string) => {
  const r = request(appSrv)[method](url).set('Host', HOST)
  return token ? r.set('Authorization', `Bearer ${token}`) : r
}

/** The agent asks for a code, its member approves it with `grant`, the agent collects its token. */
async function signInAgent(session: string[], grant: Record<string, unknown> = {}) {
  const started = await agent('post', '/kovar/api/agent/device').send({ client: 'Claude Code · Mac' })
  expect(started.status).toBe(200)
  const { deviceCode, userCode } = started.body
  const pending = await agent('post', '/kovar/api/agent/token').send({ deviceCode })
  expect(pending.body).toEqual({ error: 'authorization_pending' })
  const seen = await get(`/kovar/api/agent/requests/${userCode}`, session)
  expect(seen.body).toMatchObject({ client: 'Claude Code · Mac', studios: [{ id: 'Production', role: 'owner' }] })
  const approved = await post(
    `/kovar/api/agent/requests/${userCode}/approve`,
    { name: 'Claude Code · Mac', studioId: 'Production', access: 'agent', days: 30, ...grant },
    session,
  )
  expect(approved.status).toBe(201)
  now += 5000
  const done = await agent('post', '/kovar/api/agent/token').send({ deviceCode })
  expect(done.status).toBe(200)
  return { token: String(done.body.token), id: String(done.body.connection.id) }
}

describe('signing an agent in (kovar login)', () => {
  beforeEach(() => {
    mkdirSync(path.join(dir, 'Production'))
  })

  it('lets a member approve an agent, which then works as them within what they granted', async () => {
    const session = await ownerWithStudio()
    const { token } = await signInAgent(session)
    const me = await agent('get', '/kovar/api/agent/me', token)
    expect(me.body).toMatchObject({ user: { role: 'owner' }, studios: [{ id: 'Production', role: 'agent' }] })
    const studio = await agent('get', '/kovar/api/ws/Production/studio/', token)
    expect(studio.status).toBe(200)
    expect(studio.body.me).toMatchObject({ role: 'agent' })
    // An owner's agent may not change settings, and nothing outside the studio is open to it.
    expect((await agent('patch', '/kovar/api/ws/Production/studio/', token).send({ name: 'X' })).status).toBe(403)
    expect((await agent('get', '/kovar/api/workspaces', token)).status).toBe(401)
    expect((await agent('get', '/kovar/api/agent/connections', token)).status).toBe(401)
    // The refused write is in the audit, shown in Settings.
    const mine = await get('/kovar/api/agent/connections', session)
    expect(mine.body[0].activity).toMatchObject([
      { method: 'PATCH', path: '/kovar/api/ws/Production/studio/', status: 403, studioId: 'Production' },
    ])
  })

  it('stops the token once its member revokes it, or the agent logs out', async () => {
    const session = await ownerWithStudio()
    const a = await signInAgent(session)
    const del = await request(appSrv)
      .delete(`/kovar/api/agent/connections/${a.id}`)
      .set('Host', HOST)
      .set('Origin', ORIGIN)
      .set('Cookie', session)
    expect(del.status).toBe(204)
    expect((await agent('get', '/kovar/api/ws/Production/studio/', a.token)).status).toBe(401)

    const b = await signInAgent(session)
    expect((await agent('post', '/kovar/api/agent/logout', b.token)).status).toBe(204)
    expect((await agent('get', '/kovar/api/agent/me', b.token)).status).toBe(401)
  })

  it('lets a studio manager see and revoke the agents that reach their studio', async () => {
    const session = await ownerWithStudio()
    const a = await signInAgent(session, { access: 'read' })
    const list = await get('/kovar/api/ws/Production/studio/connections', session)
    expect(list.body).toMatchObject([{ id: a.id, role: 'reader', member: { name: expect.any(String) } }])
    // A read-only agent can't comment, let alone see who else is connected.
    expect((await agent('get', '/kovar/api/ws/Production/studio/connections', a.token)).status).toBe(403)
    const del = await request(appSrv)
      .delete(`/kovar/api/ws/Production/studio/connections/${a.id}`)
      .set('Host', HOST)
      .set('Origin', ORIGIN)
      .set('Cookie', session)
    expect(del.status).toBe(204)
    expect((await agent('get', '/kovar/api/agent/me', a.token)).status).toBe(401)
  })

  it('refuses a sign-in started by a page elsewhere, and approving without a session', async () => {
    const fromPage = await agent('post', '/kovar/api/agent/device').set('Origin', 'https://evil.test').send({})
    expect(fromPage.status).toBe(403)
    const started = await agent('post', '/kovar/api/agent/device').send({})
    const approve = await agent('post', `/kovar/api/agent/requests/${started.body.userCode}/approve`).send({
      name: 'x',
      studioId: null,
      access: 'member',
      days: 1,
    })
    expect(approve.status).toBe(403)
  })

  it("keeps the AI's memory and jobs closed unless the member gave them", async () => {
    const session = await ownerWithStudio()
    const { token } = await signInAgent(session)
    expect((await agent('get', '/kovar/api/ws/Production/memory', token)).status).toBe(403)
    const withAi = await signInAgent(session, { ai: true })
    expect((await agent('get', '/kovar/api/ws/Production/memory', withAi.token)).status).toBe(200)
  })
})
