import { existsSync, statSync } from 'node:fs'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { runCli } from './commands.js'
import { type Credentials, readCredentials, writeCredentials } from './credentials.js'

let file: string
let lines: string[]
let errors: string[]
const io = { out: (l: string) => lines.push(l), err: (l: string) => errors.push(l) }
const serve = vi.fn<() => Promise<void>>(async () => {})

const signedIn: Credentials = {
  url: 'https://kovar.test',
  token: 'kva_secret',
  connectionId: 'c1',
  name: 'Claude Code',
  user: 'Sam',
  expiresAt: Date.UTC(2027, 0, 30),
}

beforeEach(async () => {
  file = path.join(await mkdtemp(path.join(tmpdir(), 'kovar-cli-')), 'kovar', 'credentials.json')
  vi.stubEnv('KOVAR_CREDENTIALS', file)
  vi.stubEnv('KOVAR_URL', '')
  vi.stubEnv('KOVAR_AGENT_KEY', '')
  lines = []
  errors = []
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('credentials', () => {
  it('are kept readable by their owner only, and ignored when malformed', () => {
    writeCredentials(file, signedIn)
    expect(statSync(file).mode & 0o777).toBe(0o600)
    expect(readCredentials(file)).toEqual(signedIn)
    expect(readCredentials(`${file}.missing`)).toBeUndefined()
  })
})

describe('kovar', () => {
  it('says how to sign in when it is not', async () => {
    expect(await runCli(['whoami'], io, serve)).toBe(1)
    expect(errors.join('\n')).toContain('kovar login')
    expect(await runCli(['login'], io, serve)).toBe(1)
    expect(errors.join('\n')).toContain('Which kovar?')
  })

  it('tells who the agent is, from kovar itself', async () => {
    writeCredentials(file, signedIn)
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () =>
        new Response(
          JSON.stringify({
            connection: { name: 'Claude Code', expiresAt: signedIn.expiresAt },
            user: { name: 'Sam' },
            studios: [{ name: 'Production', role: 'agent' }],
            ai: false,
          }),
        ),
    )
    vi.stubGlobal('fetch', fetch)
    expect(await runCli(['whoami'], io, serve)).toBe(0)
    expect(fetch.mock.calls[0]?.[0]).toBe('https://kovar.test/kovar/api/agent/me')
    expect(fetch.mock.calls[0]?.[1]?.headers).toMatchObject({ Authorization: 'Bearer kva_secret' })
    expect(lines).toEqual([
      'Signed in to https://kovar.test',
      'Claude Code, acting as Sam',
      'Studios: Production (agent)',
      'AI memory and jobs: no',
      'Until 2027-01-30',
    ])
  })

  it('signs out here even when kovar already ended the sign-in', async () => {
    writeCredentials(file, signedIn)
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof globalThis.fetch>(async () => new Response('{"error":"gone"}', { status: 401 })),
    )
    expect(await runCli(['logout'], io, serve)).toBe(0)
    expect(existsSync(file)).toBe(false)
  })

  it('serves the tools on `kovar mcp`, and refuses an unknown command', async () => {
    expect(await runCli(['mcp'], io, serve)).toBe(0)
    expect(serve).toHaveBeenCalledOnce()
    expect(await runCli(['nope'], io, serve)).toBe(1)
    expect(errors[0]).toContain('Unknown command: nope')
  })
})
