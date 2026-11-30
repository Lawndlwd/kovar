import { setTimeout as sleep } from 'node:timers/promises'

import { z } from 'zod'

import type { Credentials } from './credentials.js'
import { httpError, parseJson } from './errors.js'

// `kovar login`: the device flow (RFC 8628). kovar gives a short code; the member opens the approval
// page in their browser (signed in as usual, with their passkey), checks the code and approves; this
// side asks every few seconds until it has its token. No key is ever copied by hand.

const Started = z.object({
  deviceCode: z.string(),
  userCode: z.string(),
  verificationPath: z.string(),
  expiresIn: z.number(),
  interval: z.number(),
})

const Collected = z.object({
  token: z.string(),
  connection: z.object({ id: z.string(), name: z.string(), expiresAt: z.number() }),
  user: z.object({ name: z.string().optional() }),
})

/** What the member needs: the code, and the page to approve it on (with the code filled in). */
export type LoginCode = { userCode: string; url: string; expiresIn: number }

export type LoginOptions = {
  /** kovar's address, e.g. https://kovar.example.com. */
  url: string
  /** What this agent is called in kovar ("Claude Code · MacBook"); the member can rename it. */
  client: string
  access?: { clientId: string; clientSecret: string } | undefined
  /** Shows the code (and opens the page) while this waits. */
  onCode: (code: LoginCode) => void
  wait?: (ms: number) => Promise<void>
}

const errorText = (body: unknown) => {
  const e = typeof body === 'object' && body !== null ? Reflect.get(body, 'error') : undefined
  return typeof e === 'string' ? e : undefined
}

/** Signs in with a code its member approves; the credentials to keep. */
export async function deviceLogin(opts: LoginOptions): Promise<Credentials> {
  const wait = opts.wait ?? ((ms: number) => sleep(ms))
  const url = opts.url.replace(/\/+$/, '')
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...(opts.access
      ? { 'CF-Access-Client-Id': opts.access.clientId, 'CF-Access-Client-Secret': opts.access.clientSecret }
      : {}),
  }
  const post = async (route: string, body: unknown) => {
    const res = await fetch(`${url}/kovar/api/agent${route}`, { method: 'POST', headers, body: JSON.stringify(body) })
    const text = await res.text()
    return { ok: res.ok, status: res.status, body: text ? parseJson(text) : null }
  }

  const start = await post('/device', { client: opts.client })
  if (!start.ok) throw httpError(start.status, errorText(start.body) ?? `kovar answered ${start.status} at ${url}`)
  const s = Started.parse(start.body)
  opts.onCode({
    userCode: s.userCode,
    url: `${url}${s.verificationPath}?code=${encodeURIComponent(s.userCode)}`,
    expiresIn: s.expiresIn,
  })

  let interval = s.interval * 1000
  for (;;) {
    await wait(interval)
    const poll = await post('/token', { deviceCode: s.deviceCode })
    if (poll.ok) {
      const got = Collected.parse(poll.body)
      return {
        url,
        token: got.token,
        connectionId: got.connection.id,
        name: got.connection.name,
        user: got.user.name ?? '',
        expiresAt: got.connection.expiresAt,
        ...(opts.access ? { access: opts.access } : {}),
      }
    }
    const error = errorText(poll.body)
    if (error === 'authorization_pending') continue
    if (error === 'slow_down') {
      interval += 5000
      continue
    }
    if (error === 'access_denied') throw httpError(403, 'The sign-in was declined in kovar')
    if (error === 'expired_token')
      throw httpError(408, 'The code expired before it was approved: run `kovar login` again')
    throw httpError(poll.status, error ?? `kovar answered ${poll.status}`)
  }
}
