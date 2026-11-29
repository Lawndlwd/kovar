import { createWriteStream } from 'node:fs'
import { mkdir, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import type { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

import type { StudioFile } from '@kovar/db'
import { httpError } from '@kovar/jobs'

import { presign, type S3Settings } from '../media/s3.js'

/**
 * Read links are signed for a fixed window, not the second they're asked for: within a window a file
 * keeps one address, so the browser can cache it (a file never changes once uploaded). Each link is
 * valid for two windows, so one handed out at a window's end still works for a full window.
 */
const READ_WINDOW_SECONDS = 6 * 3600
/** How long the browser keeps a file's bytes: at most what its link has left. */
export const FILE_CACHE = `private, max-age=${READ_WINDOW_SECONDS}, immutable`
/** How long the browser keeps kovar's redirect to a file (or a file served from disk). */
export const REDIRECT_CACHE = 'private, max-age=1800'

/** Where the browser sends a file's bytes. */
type UploadTarget = { url: string; method: 'PUT'; headers: Record<string, string> }

/**
 * Where a studio's files are kept. With a bucket (KOVAR_S3_* and KOVAR_S3_BUCKET), the browser
 * uploads and reads straight from it with short-lived signed links, so files never pass through
 * this server. Without one (local dev), they are kept on this server's disk.
 */
export type FileStorage =
  | {
      kind: 's3'
      /** The bucket's name (Studio settings › Storage says where files go). */
      bucket: string
      /** The bucket's origin, for the page's Content-Security-Policy. */
      origin: string
      upload: (file: StudioFile) => UploadTarget
      /** A link that works for a few hours; `download` asks the browser to save it. */
      read: (file: StudioFile, download: boolean) => string
      /** The stored object's size, or null when it isn't there. */
      size: (file: StudioFile) => Promise<number | null>
      remove: (file: StudioFile) => Promise<void>
    }
  | {
      kind: 'disk'
      /** Where the bytes go (`/files/:id/content`, through this server). */
      upload: (file: StudioFile, contentUrl: string) => UploadTarget
      /** Writes the upload, refusing more than `max` bytes; returns its size. */
      write: (file: StudioFile, body: Readable, max: number) => Promise<number>
      path: (file: StudioFile) => string
      size: (file: StudioFile) => Promise<number | null>
      remove: (file: StudioFile) => Promise<void>
    }

/** `attachment` or `inline`, with the name encoded for any language (RFC 6266). */
export const disposition = (kind: 'attachment' | 'inline', name: string) =>
  `${kind}; filename="${name.replaceAll(/[^\x20-\x7e]|["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`

export function s3Storage(
  s: S3Settings,
  bucket: string,
  fetchFn: typeof fetch = fetch,
  now: () => number = Date.now,
  /** How long an upload link works (KOVAR_UPLOAD_LINK_MIN). */
  uploadSeconds = 3600,
): FileStorage {
  const objectPath = (f: StudioFile) => `/${bucket}/${f.key}`
  return {
    kind: 's3',
    bucket,
    origin: new URL(s.endpoint).origin,
    upload: (f) => ({
      url: presign(s, s.endpoint, objectPath(f), { method: 'PUT', expires: uploadSeconds }),
      method: 'PUT',
      headers: { 'content-type': f.mime },
    }),
    read: (f, download) => {
      const window = READ_WINDOW_SECONDS * 1000
      return presign(s, s.endpoint, objectPath(f), {
        now: new Date(Math.floor(now() / window) * window),
        expires: 2 * READ_WINDOW_SECONDS,
        query: {
          'response-cache-control': FILE_CACHE,
          'response-content-disposition': disposition(download ? 'attachment' : 'inline', f.name),
          'response-content-type': f.mime,
        },
      })
    },
    async size(f) {
      const res = await fetchFn(presign(s, s.endpoint, objectPath(f), { method: 'HEAD', expires: 60 }), {
        method: 'HEAD',
        signal: AbortSignal.timeout(10_000),
      })
      if (res.status === 404) return null
      if (!res.ok) throw httpError(502, `The bucket answered ${res.status}`)
      return Number(res.headers.get('content-length') ?? 0)
    },
    async remove(f) {
      const res = await fetchFn(presign(s, s.endpoint, objectPath(f), { method: 'DELETE', expires: 60 }), {
        method: 'DELETE',
        signal: AbortSignal.timeout(10_000),
      })
      if (!res.ok && res.status !== 404) throw httpError(502, `The bucket answered ${res.status}`)
    },
  }
}

export function diskStorage(dir: string): FileStorage {
  const root = path.resolve(dir)
  const fileOf = (f: StudioFile) => {
    const p = path.resolve(root, f.key)
    if (!p.startsWith(`${root}${path.sep}`)) throw httpError(400, 'Bad file key')
    return p
  }
  return {
    kind: 'disk',
    upload: (f, contentUrl) => ({ url: contentUrl, method: 'PUT', headers: { 'content-type': f.mime } }),
    path: fileOf,
    async write(f, body, max) {
      const p = fileOf(f)
      await mkdir(path.dirname(p), { recursive: true })
      let n = 0
      body.on('data', (chunk: Buffer) => {
        n += chunk.length
        if (n > max) body.destroy(httpError(413, 'This file is bigger than the upload limit'))
      })
      try {
        await pipeline(body, createWriteStream(p))
      } catch (err) {
        await rm(p, { force: true })
        throw err
      }
      return n
    },
    async size(f) {
      const st = await stat(fileOf(f)).catch(() => null)
      return st ? st.size : null
    },
    async remove(f) {
      await rm(path.dirname(fileOf(f)), { recursive: true, force: true })
    },
  }
}
