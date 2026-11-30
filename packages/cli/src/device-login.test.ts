import { afterEach, describe, expect, it, vi } from 'vitest'

import { deviceLogin, type LoginCode } from './device-login.js'

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** A kovar that answers the agent's requests in turn. */
function kovar(answers: Response[]) {
  const calls: Array<{ url: string; body: unknown; headers: Record<string, string> }> = []
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (url, init) => {
      calls.push({
        url: typeof url === 'string' ? url : '',
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : null,
        headers: Object.fromEntries(Object.entries(init?.headers ?? {})),
      })
      const next = answers.shift()
      if (!next) throw new Error('unexpected request')
      return next
    }),
  )
  return calls
}

const started = () =>
  json(200, {
    deviceCode: 'kvd_x',
    userCode: 'BCDF-GHJK',
    verificationPath: '/connect',
    expiresIn: 600,
    interval: 5,
  })
const wait = async () => {}

const collected = json(200, {
  token: 'kva_t',
  connection: { id: 'c1', name: 'Claude Code', expiresAt: 99 },
  user: { id: 'u1', name: 'Sam' },
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('deviceLogin', () => {
  it('shows the code, waits for the approval, and keeps the token', async () => {
    const calls = kovar([
      started(),
      json(400, { error: 'authorization_pending' }),
      json(400, { error: 'slow_down' }),
      collected,
    ])
    const shown: LoginCode[] = []
    const waits: number[] = []
    const creds = await deviceLogin({
      url: 'https://kovar.test/',
      client: 'Claude Code',
      access: { clientId: 'id', clientSecret: 'secret' },
      onCode: (c) => shown.push(c),
      wait: async (ms) => {
        waits.push(ms)
      },
    })
    expect(shown).toEqual([{ userCode: 'BCDF-GHJK', url: 'https://kovar.test/connect?code=BCDF-GHJK', expiresIn: 600 }])
    // Slower after kovar asked it to.
    expect(waits).toEqual([5000, 5000, 10000])
    expect(calls[0]).toMatchObject({
      url: 'https://kovar.test/kovar/api/agent/device',
      body: { client: 'Claude Code' },
    })
    expect(calls[0]?.headers).toMatchObject({ 'CF-Access-Client-Id': 'id' })
    expect(calls[1]?.body).toEqual({ deviceCode: 'kvd_x' })
    expect(creds).toEqual({
      url: 'https://kovar.test',
      token: 'kva_t',
      connectionId: 'c1',
      name: 'Claude Code',
      user: 'Sam',
      expiresAt: 99,
      access: { clientId: 'id', clientSecret: 'secret' },
    })
  })

  it('stops when the member declines, or the code runs out', async () => {
    kovar([started(), json(403, { error: 'access_denied' })])
    await expect(deviceLogin({ url: 'https://k.test', client: 'x', onCode: () => {}, wait })).rejects.toThrow(
      'declined',
    )
    kovar([started(), json(400, { error: 'expired_token' })])
    await expect(deviceLogin({ url: 'https://k.test', client: 'x', onCode: () => {}, wait })).rejects.toThrow('expired')
  })

  it("says what kovar said when it can't start", async () => {
    kovar([json(429, { error: 'Too many sign-ins, try again later' })])
    await expect(deviceLogin({ url: 'https://k.test', client: 'x', onCode: () => {} })).rejects.toThrow('Too many')
  })
})
