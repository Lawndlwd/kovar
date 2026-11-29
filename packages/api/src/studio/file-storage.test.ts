import type { StudioFile } from '@kovar/db'
import { describe, expect, it } from 'vitest'

import { disposition, FILE_CACHE, s3Storage } from './file-storage.js'

const FILE: StudioFile = {
  id: 'f1',
  studioId: 'prod',
  folderId: null,
  pieceId: null,
  name: 'cut één.mp4',
  mime: 'video/mp4',
  size: 0,
  storage: 's3',
  key: 'studios/prod/f1/cut één.mp4',
  state: 'uploading',
  uploadedBy: 'u1',
  createdAt: 0,
}

const SETTINGS = { endpoint: 'https://s3.fr-par.scw.cloud', region: 'fr-par', accessKey: 'AK', secretKey: 'SK' }

describe('s3Storage', () => {
  it('signs uploads and reads for the object in the bucket', () => {
    const s = s3Storage(SETTINGS, 'media')
    if (s.kind !== 's3') throw new Error('not s3')
    const up = new URL(s.upload(FILE).url)
    expect(up.origin + up.pathname).toBe('https://s3.fr-par.scw.cloud/media/studios/prod/f1/cut%20%C3%A9%C3%A9n.mp4')
    const read = new URL(s.read(FILE, true))
    expect(read.searchParams.get('response-content-disposition')).toMatch(/^attachment; .*filename\*=UTF-8''cut/)
    expect(up.searchParams.get('X-Amz-Signature')).not.toBe(read.searchParams.get('X-Amz-Signature'))
  })

  it('gives a file one read link per window, cacheable, valid for two windows', () => {
    const H = 3600 * 1000
    let t = Date.UTC(2026, 10, 28, 6, 0, 0) + 10 * 60 * 1000 // 06:10, in the 06:00–12:00 window
    const s = s3Storage(SETTINGS, 'media', fetch, () => t)
    if (s.kind !== 's3') throw new Error('not s3')
    const first = s.read(FILE, false)
    t += 5 * H // 11:10, same window
    expect(s.read(FILE, false)).toBe(first)
    t += H // 12:10, next window
    expect(s.read(FILE, false)).not.toBe(first)
    const u = new URL(first)
    expect(u.searchParams.get('X-Amz-Date')).toBe('20261128T060000Z')
    expect(u.searchParams.get('X-Amz-Expires')).toBe(String(12 * 3600))
    expect(u.searchParams.get('response-cache-control')).toBe(FILE_CACHE)
  })

  it('asks the bucket for the size, and treats a missing object as not uploaded', async () => {
    const calls: string[] = []
    const fake = (status: number, length = '0') =>
      (async (url: string | URL | Request, init?: RequestInit) => {
        const href = typeof url === 'string' ? url : url instanceof URL ? url.href : url.url
        calls.push(`${init?.method ?? 'GET'} ${href.split('?')[0]}`)
        return new Response(null, { status, headers: { 'content-length': length } })
      }) as typeof fetch
    expect(await s3Storage(SETTINGS, 'media', fake(200, '42')).size(FILE)).toBe(42)
    expect(await s3Storage(SETTINGS, 'media', fake(404)).size(FILE)).toBeNull()
    await s3Storage(SETTINGS, 'media', fake(204)).remove(FILE)
    expect(calls.at(-1)).toMatch(/^DELETE https:\/\/s3\.fr-par\.scw\.cloud\/media\/studios/)
  })
})

describe('disposition', () => {
  it('keeps any name readable and safe in the header', () => {
    expect(disposition('inline', 'a"b é.png')).toBe(`inline; filename="a_b _.png"; filename*=UTF-8''a%22b%20%C3%A9.png`)
  })
})
