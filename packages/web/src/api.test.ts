import { afterEach, describe, expect, it, vi } from 'vitest'

import { api, ApiError } from './api'

describe('request errors', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('throw ApiError with the status, the server message and the body', async () => {
    const body = { error: 'Brief was changed while you were typing', current: { version: 3 } }
    vi.stubGlobal('fetch', async () => Response.json(body, { status: 409, statusText: 'Conflict' }))
    const err: unknown = await api.savePage('w', 'p1', 'pg1', 'x', 2).catch((caught: unknown) => caught)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 409, message: 'Brief was changed while you were typing', body })
  })

  it('fall back to the status line without a JSON error', async () => {
    vi.stubGlobal('fetch', async () => new Response('oops', { status: 502, statusText: 'Bad Gateway' }))
    await expect(api.config()).rejects.toMatchObject({ status: 502, message: '502 Bad Gateway' })
  })
})
