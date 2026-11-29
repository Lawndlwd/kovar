import { type Invite, SettingsStore, StudioStore, type UserPatch } from '@kovar/db'
import { badRequest, httpError } from '@kovar/jobs'
import express, { type Request, type Response, Router } from 'express'

import { AuthenticationBody, CodeBody, InviteBody, RegistrationBody } from '../body.js'
import type { Mailer } from '../mail/mailer.js'
import { cookieJar, parseCookies } from './cookies.js'
import { randomToken } from './crypto.js'
import { clientIp, needOwner, sessionOf, userOf } from './guard.js'
import { sendInvite } from './invite-mail.js'
import { type Auth, toAuthentication, toRegistration } from './service.js'
import type { Session } from './store.js'

// Sign-in and account security. Mounted at /kovar/api/auth, behind the guard: status, setup, login,
// recovery and logout are public (see guard.ts), everything else needs a session.

const CEREMONY_MS = 5 * 60_000

const denied = (msg = 'Not signed in') => httpError(401, msg)

const device = (req: Request) => req.get('user-agent') ?? 'unknown'
const need = (req: Request) => {
  const s = sessionOf(req)
  if (!s) throw denied()
  return s
}

/** An invite as the owner sees it in the list (never its code). */
const pending = (i: Invite) => ({
  id: i.id,
  email: i.email,
  name: i.name,
  role: i.role,
  workspace: i.workspace,
  studioRole: i.studioRole,
  channels: i.channels,
  createdAt: i.createdAt,
  expiresAt: i.expiresAt,
  sentAt: i.sentAt,
})

export function authRoutes(auth: Auth, mailer: Mailer): Router {
  const r = Router()
  const jar = cookieJar(auth.cfg.origin)
  const ceremonyId = (req: Request) => parseCookies(req.get('cookie')).get(jar.ceremony)
  const endCeremony = (res: Response) => res.append('Set-Cookie', jar.set(jar.ceremony, '', 0))
  /** The names of the channels an invite limits them to; empty: every channel. */
  const seesOf = (i: Invite): string[] => {
    const config = i.workspace && i.channels.length > 0 ? new StudioStore(auth.db).config(i.workspace) : undefined
    return config ? i.channels.flatMap((id) => config.channels.find((c) => c.id === id)?.name ?? []) : []
  }
  r.use(express.json({ limit: '32kb' }))
  r.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })

  const ip = (req: Request) => clientIp(auth, req)
  const keys = (req: Request) => ['global', ip(req)]

  const beginCeremony = (res: Response, kind: Parameters<Auth['startCeremony']>[0], session: Session | null) => {
    const c = auth.startCeremony(kind, session?.id ?? null)
    res.append('Set-Cookie', jar.set(jar.ceremony, c.id, CEREMONY_MS))
    return c.challenge
  }

  const slowDown = (req: Request) => {
    const wait = auth.limiter.retryAfter(keys(req))
    if (wait > 0) throw Object.assign(httpError(429, 'Too many attempts, try again later'), { retryAfter: wait })
  }
  const failed = (req: Request, what: string) => {
    if (auth.limiter.fail(keys(req))) auth.alert('Sign-in locked', `Repeated failed ${what} from ${ip(req)}`)
    return denied(`${what[0]?.toUpperCase() ?? ''}${what.slice(1)} failed`)
  }

  const signIn = async (req: Request, res: Response, userId: string, how: string) => {
    auth.limiter.succeed(keys(req))
    const { token } = await auth.store.createSession(userId, { ip: ip(req), userAgent: device(req) })
    res.append('Set-Cookie', jar.set(jar.session, token, auth.cfg.maxAgeMs))
    auth.alert('New sign-in', `${how} · ${ip(req)} · ${device(req)}`)
  }

  /** Sensitive changes need a passkey check from the last few minutes. */
  const needRecent = (req: Request) => {
    const s = need(req)
    if (auth.now() - s.authAt > auth.cfg.stepUpMs)
      throw Object.assign(httpError(403, 'Confirm with your passkey first'), { stepUp: true })
    return s
  }

  r.get('/status', async (req, res) => {
    const session = sessionOf(req)
    const user = session ? auth.store.getUser(session.userId) : undefined
    res.json({
      authenticated: !!session,
      setupRequired: !(await auth.store.hasCredentials()),
      ...(session && user
        ? {
            user: { id: user.id, name: user.name, email: user.email, avatar: user.avatar, role: user.role },
            recoveryCodesLeft: await auth.store.recoveryCodesLeft(session.userId),
          }
        : {}),
    })
  })

  // ── first passkey, with the setup code from the server log ──

  r.post('/setup/options', async (req, res) => {
    slowDown(req)
    if (await auth.store.hasCredentials()) throw httpError(409, 'kovar is already set up')
    if (!auth.checkSetupCode(CodeBody.parse(req.body).code)) throw failed(req, 'setup code')
    const userHandle = randomToken(16)
    const challenge = beginCeremony(res, 'setup', null)
    res.json(await auth.webauthn.registrationOptions(userHandle, [], challenge))
  })

  r.post('/setup/verify', async (req, res) => {
    const body = RegistrationBody.parse(req.body)
    const challenge = auth.takeCeremony(ceremonyId(req), 'setup', null)
    endCeremony(res)
    if (!challenge) throw badRequest('Start again: the setup expired')
    if (await auth.store.hasCredentials()) throw httpError(409, 'kovar is already set up')
    const passkey = await auth.webauthn.verifyRegistration(toRegistration(body.response), challenge)
    if (!passkey) throw failed(req, 'passkey registration')
    const userId = randomToken(12)
    const userHandle = randomToken(16)
    const user = auth.store.createUser(userId, userHandle, body.name || 'Owner', { role: 'owner' })
    await auth.store.addCredential(userId, { ...passkey, name: body.name || 'First passkey' })
    auth.endSetup()
    const recoveryCodes = await auth.store.newRecoveryCodes(userId)
    await signIn(req, res, userId, 'setup')
    auth.alert('kovar set up', `First passkey registered by ${user.name} from ${ip(req)}`)
    res.status(201).json({ recoveryCodes })
  })

  // ── sign in (or confirm, when already signed in) with a passkey ──

  r.post('/login/options', async (req, res) => {
    slowDown(req)
    const challenge = beginCeremony(res, 'login', sessionOf(req))
    res.json(await auth.webauthn.authenticationOptions(challenge))
  })

  r.post('/login/verify', async (req, res) => {
    slowDown(req)
    const body = AuthenticationBody.parse(req.body)
    const session = sessionOf(req)
    const challenge = auth.takeCeremony(ceremonyId(req), 'login', session?.id ?? null)
    endCeremony(res)
    if (!challenge) throw badRequest('Start again: the sign-in expired')
    const found = await auth.store.findCredentialById(body.response.id)
    const counter = found
      ? await auth.webauthn.verifyAuthentication(toAuthentication(body.response), challenge, found).catch(() => null)
      : null
    if (!found || counter === null) throw failed(req, 'passkey sign-in')
    await auth.store.useCredential(found.id, counter)
    if (session) {
      auth.limiter.succeed(keys(req))
      await auth.store.stepUp(session.id)
    } else {
      await signIn(req, res, found.userId, `passkey "${found.name}"`)
    }
    res.json({ ok: true })
  })

  r.post('/recovery', async (req, res) => {
    slowDown(req)
    // Recovery needs to know which user — for multi-user, we need the user to identify themselves.
    // For now, recovery works for any user whose code matches (tries each user).
    const code = CodeBody.parse(req.body).code
    for (const u of auth.store.listUsers()) {
      if (await auth.store.consumeRecoveryCode(u.id, code)) {
        await signIn(req, res, u.id, `recovery code (${await auth.store.recoveryCodesLeft(u.id)} left)`)
        res.json({ ok: true })
        return
      }
    }
    throw failed(req, 'recovery code')
  })

  r.post('/logout', async (req, res) => {
    const s = sessionOf(req)
    if (s) await auth.store.revokeSession(s.id)
    res.append('Set-Cookie', jar.set(jar.session, '', 0))
    res.status(204).end()
  })

  // ── current user ──

  r.get('/me', (req, res) => {
    const user = userOf(auth, req)
    if (!user) throw denied()
    res.json({ id: user.id, name: user.name, email: user.email, avatar: user.avatar, role: user.role })
  })

  // ── invite flow ──

  // A member is invited into one studio (a workspace), with their role in it: with no studio they'd
  // have nowhere to go, since only owners and admins start studios. Admins own every studio already.
  // With an email address the invite is sent (Settings › Mail); the link is returned either way.
  const linkOf = (code: string) => `${auth.cfg.origin}/invite/${code}`

  r.post('/invite', async (req, res) => {
    const { user } = needOwner(auth, req)
    const body = InviteBody.parse(req.body ?? {})
    if (body.role === 'member' && !body.workspace) throw badRequest('Pick the workspace they join')
    const config = body.workspace ? new StudioStore(auth.db).config(body.workspace) : undefined
    if (body.workspace && !config) throw httpError(409, `${body.workspace} isn't a studio yet: start its studio first`)
    if (config && body.channels.some((c) => !config.channels.some((ch) => ch.id === c)))
      throw httpError(404, 'Unknown channel')
    const { code, invite } = auth.createInvite(
      {
        email: body.email ?? null,
        name: body.name || null,
        note: body.note || null,
        role: body.role,
        workspace: body.workspace ?? null,
        studioRole: body.workspace ? body.studioRole : null,
        channels: body.workspace && body.studioRole !== 'owner' ? body.channels : [],
      },
      user.id,
    )
    const sent = await sendInvite(mailer, auth.invites, invite, user.name, linkOf(code))
    res.status(201).json({ code, link: linkOf(code), ...pending(invite), ...sent })
  })

  r.get('/invites', (req, res) => {
    needOwner(auth, req)
    res.json(auth.invites.list().map(pending))
  })

  r.post('/invites/:id/resend', async (req, res) => {
    const { user } = needOwner(auth, req)
    const renewed = auth.renewInvite(req.params.id)
    if (!renewed) throw httpError(404, 'That invite is gone')
    const sent = await sendInvite(mailer, auth.invites, renewed.invite, user.name, linkOf(renewed.code))
    res.json({ code: renewed.code, link: linkOf(renewed.code), ...pending(renewed.invite), ...sent })
  })

  r.delete('/invites/:id', (req, res) => {
    needOwner(auth, req)
    auth.invites.revoke(req.params.id)
    res.status(204).end()
  })

  // Public (the link is the key): who the invite is for, so the join page can greet them.
  r.post('/invite/info', (req, res) => {
    slowDown(req)
    const invite = auth.checkInvite(CodeBody.parse(req.body).code)
    if (!invite) throw badRequest('This invite code is invalid or expired')
    res.json({
      name: invite.name,
      org: new SettingsStore(auth.db).orgName() || invite.workspace,
      workspace: invite.workspace,
      studio: invite.workspace ? (new StudioStore(auth.db).get(invite.workspace)?.name ?? null) : null,
      role: invite.role,
      studioRole: invite.studioRole,
      invitedBy: auth.store.users.get(invite.createdBy)?.name ?? null,
      sees: seesOf(invite),
      note: invite.note,
    })
  })

  r.post('/invite/options', async (req, res) => {
    slowDown(req)
    const { code } = CodeBody.parse(req.body)
    const invite = auth.checkInvite(code)
    if (!invite) throw badRequest('This invite code is invalid or expired')
    const userHandle = randomToken(16)
    const challenge = beginCeremony(res, 'invite', null)
    res.json(await auth.webauthn.registrationOptions(userHandle, [], challenge))
  })

  r.post('/invite/verify', async (req, res) => {
    const body = RegistrationBody.parse(req.body)
    const inviteCode = req.body?.code
    if (!inviteCode || typeof inviteCode !== 'string') throw badRequest('Missing invite code')
    const challenge = auth.takeCeremony(ceremonyId(req), 'invite', null)
    endCeremony(res)
    if (!challenge) throw badRequest('Start again: the registration expired')
    const invite = auth.consumeInvite(inviteCode)
    if (!invite) throw badRequest('This invite code is invalid or expired')
    const passkey = await auth.webauthn.verifyRegistration(toRegistration(body.response), challenge)
    if (!passkey) throw failed(req, 'passkey registration')
    const userId = randomToken(12)
    const userHandle = randomToken(16)
    const name = body.name || invite.name || 'Team member'
    const user = auth.store.createUser(userId, userHandle, name, {
      role: invite.role,
      ...(invite.email ? { email: invite.email } : {}),
    })
    // Into the studio they were invited to (still there: it could have been removed since).
    const studios = new StudioStore(auth.db)
    const workspace = invite.workspace && studios.get(invite.workspace) ? invite.workspace : null
    if (workspace && invite.role === 'member')
      studios.setMember(workspace, userId, invite.studioRole ?? 'producer', invite.channels)
    await auth.store.addCredential(userId, { ...passkey, name: `${name}'s passkey` })
    const recoveryCodes = await auth.store.newRecoveryCodes(userId)
    await signIn(req, res, userId, `invite (${invite.role})`)
    auth.alert('New member joined', `${user.name} (${invite.role}) from ${ip(req)}`)
    res.status(201).json({
      recoveryCodes,
      user: { id: user.id, name: user.name, role: user.role },
      ...(workspace ? { workspace } : {}),
    })
  })

  // ── user management (owner only) ──

  r.get('/users', (req, res) => {
    need(req)
    res.json(
      auth.store.listUsers().map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        avatar: u.avatar,
        role: u.role,
        createdAt: u.created_at,
      })),
    )
  })

  r.patch('/users/:id', (req, res) => {
    needOwner(auth, req)
    const target = auth.store.getUser(req.params.id)
    if (!target) throw httpError(404, 'User not found')
    const patch: UserPatch = {}
    if (req.body?.name) patch.name = req.body.name
    if (req.body?.email !== undefined) patch.email = req.body.email
    if (req.body?.avatar !== undefined) patch.avatar = req.body.avatar
    if (req.body?.role && ['admin', 'member', 'viewer'].includes(req.body.role)) patch.role = req.body.role
    const updated = auth.store.users.update(req.params.id, patch)
    if (!updated) throw httpError(404, 'User not found')
    res.json({ id: updated.id, name: updated.name, email: updated.email, avatar: updated.avatar, role: updated.role })
  })

  r.delete('/users/:id', (req, res) => {
    const { session } = needOwner(auth, req)
    if (req.params.id === session.userId) throw httpError(409, 'Cannot remove yourself')
    if (!auth.store.users.delete(req.params.id)) throw httpError(404, 'User not found')
    res.status(204).end()
  })

  // ── passkeys ──

  r.get('/passkeys', async (req, res) => {
    const s = need(req)
    res.json(
      (await auth.store.credentials(s.userId)).map((c) => ({
        id: c.id,
        name: c.name,
        createdAt: c.createdAt,
        lastUsedAt: c.lastUsedAt ?? null,
      })),
    )
  })

  r.post('/passkeys/options', async (req, res) => {
    const s = needRecent(req)
    const challenge = beginCeremony(res, 'add', s)
    const user = auth.store.getUser(s.userId)
    res.json(
      await auth.webauthn.registrationOptions(
        user?.user_handle ?? randomToken(16),
        await auth.store.credentials(s.userId),
        challenge,
      ),
    )
  })

  r.post('/passkeys/verify', async (req, res) => {
    const s = needRecent(req)
    const body = RegistrationBody.parse(req.body)
    const challenge = auth.takeCeremony(ceremonyId(req), 'add', s.id)
    endCeremony(res)
    if (!challenge) throw badRequest('Start again: adding the passkey expired')
    const passkey = await auth.webauthn.verifyRegistration(toRegistration(body.response), challenge)
    if (!passkey) throw badRequest('The passkey could not be verified')
    const cred = await auth.store.addCredential(s.userId, { ...passkey, name: body.name || 'Passkey' })
    auth.alert('Passkey added', `"${cred.name}" from ${ip(req)}`)
    res.status(201).json({ id: cred.id, name: cred.name, createdAt: cred.createdAt, lastUsedAt: null })
  })

  r.delete('/passkeys/:id', async (req, res) => {
    const s = needRecent(req)
    const creds = await auth.store.credentials(s.userId)
    if (creds.length <= 1) throw httpError(409, 'Cannot remove the last passkey')
    const cred = creds.find((c) => c.id === req.params.id)
    await auth.store.removeCredential(s.userId, req.params.id)
    auth.alert('Passkey removed', `"${cred?.name ?? req.params.id}" from ${ip(req)}`)
    res.status(204).end()
  })

  // ── sessions ──

  r.get('/sessions', async (req, res) => {
    const current = need(req)
    res.json(
      (await auth.store.sessions(current.userId)).map((s) => ({
        id: s.id,
        createdAt: s.createdAt,
        lastSeenAt: s.lastSeenAt,
        ip: s.ip,
        userAgent: s.userAgent,
        current: s.id === current.id,
      })),
    )
  })

  r.delete('/sessions/:id', async (req, res) => {
    const current = need(req)
    await auth.store.revokeSession(req.params.id)
    if (req.params.id === current.id) res.append('Set-Cookie', jar.set(jar.session, '', 0))
    res.status(204).end()
  })

  r.post('/sessions/revoke-others', async (req, res) => {
    const current = need(req)
    const n = await auth.store.revokeSessions(current.userId, current.id)
    if (n > 0) auth.alert('Signed out elsewhere', `${n} other session(s) ended from ${ip(req)}`)
    res.json({ revoked: n })
  })

  // ── recovery codes ──

  r.post('/recovery-codes', async (req, res) => {
    const s = needRecent(req)
    const codes = await auth.store.newRecoveryCodes(s.userId)
    auth.alert('New recovery codes', `Generated from ${ip(req)}; the old ones no longer work`)
    res.json({ recoveryCodes: codes })
  })

  return r
}
