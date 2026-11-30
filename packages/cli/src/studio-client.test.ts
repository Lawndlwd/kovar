import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { remote } from './remote.js'
import { mimeOf, remoteStudio, studioCall, studioName, studioUpload } from './studio-client.js'

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown }

/** A fake kovar: answers each call with the next reply, and remembers what it was asked. */
function fakeKovar(replies: Array<{ status?: number; body?: unknown }>) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (url, init) => {
      calls.push({
        url: typeof url === 'string' ? url : url instanceof URL ? url.href : url.url,
        method: init?.method ?? 'GET',
        headers: Object.fromEntries(Object.entries(init?.headers ?? {})),
        body: init?.body,
      })
      const r = replies.shift() ?? {}
      return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status ?? 200 })
    }),
  )
  return calls
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('the studio client', () => {
  it('works from outside kovar with a key, through Cloudflare Access when set', async () => {
    vi.stubEnv('KOVAR_URL', 'https://kovar.example.net/')
    vi.stubEnv('KOVAR_AGENT_KEY', 'kvr_abc')
    vi.stubEnv('CF_ACCESS_CLIENT_ID', 'id')
    vi.stubEnv('CF_ACCESS_CLIENT_SECRET', 'secret')
    const calls = fakeKovar([
      { body: [{ id: 'p1' }] },
      { status: 403, body: { error: "Your role (agent) can't do that here" } },
    ])
    const t = remoteStudio(remote() ?? { url: '', headers: {} })
    expect(await studioCall(t, 'GET', '/Users/me/prodaction', '/pieces')).toEqual([{ id: 'p1' }])
    expect(calls[0]).toMatchObject({
      url: 'https://kovar.example.net/kovar/api/ws/prodaction/studio/pieces',
      headers: { Authorization: 'Bearer kvr_abc', 'CF-Access-Client-Id': 'id', 'CF-Access-Client-Secret': 'secret' },
    })
    await expect(studioCall(t, 'POST', 'prodaction', '/pieces/p1/approve', {})).rejects.toThrow("can't do that")
  })

  it('uploads a local file where kovar says, then has kovar check it', async () => {
    vi.stubEnv('KOVAR_URL', 'https://kovar.example.net')
    vi.stubEnv('KOVAR_AGENT_KEY', 'kvr_abc')
    const dir = await mkdtemp(path.join(tmpdir(), 'upload-'))
    const file = path.join(dir, 'cut.mp4')
    await writeFile(file, 'video bytes')
    const calls = fakeKovar([
      {
        status: 201,
        body: {
          file: { id: 'f1', name: 'cut.mp4' },
          upload: { url: 'https://s3.example/b/cut?sig', method: 'PUT', headers: { 'content-type': 'video/mp4' } },
        },
      },
      {},
      { body: { id: 'f1', state: 'ready' } },
    ])
    expect(await studioUpload(remoteStudio(remote() ?? { url: '', headers: {} }), 'prod', file, 'p1')).toEqual({
      id: 'f1',
      state: 'ready',
    })
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'POST https://kovar.example.net/kovar/api/ws/prod/studio/files',
      'PUT https://s3.example/b/cut?sig',
      'POST https://kovar.example.net/kovar/api/ws/prod/studio/files/f1/done',
    ])
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: 'cut.mp4', mime: 'video/mp4', size: 11, pieceId: 'p1' })
    // The bucket's signed link carries its own rights: the key isn't sent there.
    expect(calls[1]?.headers.Authorization).toBeUndefined()
  })

  it('names files and studios', () => {
    expect(mimeOf('/a/Cover.PNG')).toBe('image/png')
    expect(mimeOf('/a/x.unknown')).toBe('application/octet-stream')
    expect(studioName('prodaction')).toBe('prodaction')
  })
})
