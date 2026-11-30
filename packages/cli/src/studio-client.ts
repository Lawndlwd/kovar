import { openAsBlob } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'

import { httpError } from './errors.js'
import { type Method, type Remote, remoteCall } from './remote.js'

// How the studio tools reach a studio. Two ways, same routes and rules (an agent reads, writes pieces
// and comments, records numbers; approving, posting and settings stay with people):
//   - anywhere (Claude Code on a Mac): kovar's public address, signed in with `kovar login` or a
//     studio key (`remoteStudio`);
//   - inside kovar (its own AI): the api's internal port, as the agent "ai" (@kovar/jobs gives that one).

/** How the studio tools reach kovar. */
export type StudioTransport = {
  /** Calls a route of studio `ws` (`/pieces`, `/pieces/<id>/comments`…); its JSON answer. */
  call: (method: Method, ws: string, route: string, body?: unknown) => Promise<unknown>
  /** An upload address on kovar itself (relative): where it is, and what the request carries. */
  resolve: (url: string) => { url: string; headers: Record<string, string> }
}

/** Reaching a studio at kovar's public address. */
export const remoteStudio = (r: Remote): StudioTransport => ({
  call: (method, ws, route, body) => remoteCall(r, method, `/ws/${encodeURIComponent(ws)}/studio${route}`, body),
  resolve: (url) => ({ url: `${r.url}${url}`, headers: r.headers }),
})

/** A studio is named after its workspace; a path (the current project) means its folder's name. */
export const studioName = (workspace: string) => (path.isAbsolute(workspace) ? path.basename(workspace) : workspace)

/** Calls a studio route of `workspace`'s studio. */
export const studioCall = (t: StudioTransport, method: Method, workspace: string, route: string, body?: unknown) =>
  t.call(method, studioName(workspace), route, body)

const MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.srt': 'text/plain',
  '.json': 'application/json',
}

export const mimeOf = (file: string) => MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream'

type Upload = {
  file: { id: string; name: string }
  upload: { url: string; method: 'PUT'; headers: Record<string, string> }
}

const isUpload = (v: unknown): v is Upload =>
  typeof v === 'object' && v !== null && 'file' in v && 'upload' in v && typeof v.upload === 'object'

/**
 * Puts a local file in the studio's Library (on a piece when given): kovar says where the bytes go
 * (the studio bucket, or kovar itself without one), they are sent there, then kovar checks them.
 */
export async function studioUpload(
  t: StudioTransport,
  workspace: string,
  file: string,
  pieceId?: string,
): Promise<unknown> {
  const st = await stat(file)
  if (!st.isFile()) throw httpError(400, `${file} is not a file`)
  const made = await studioCall(t, 'POST', workspace, '/files', {
    name: path.basename(file),
    mime: mimeOf(file),
    size: st.size,
    ...(pieceId ? { pieceId } : {}),
  })
  if (!isUpload(made)) throw httpError(502, 'kovar gave no upload address')
  const { url, headers } = made.upload
  // An address on kovar itself (no bucket) is relative, and wants the same key as any call; a
  // bucket's signed link carries its own rights.
  const target = /^https?:\/\//.test(url) ? { url, headers: {} } : t.resolve(url)
  // A file-backed blob: read as it is sent (videos can be gigabytes), with its length, which a
  // bucket wants.
  const res = await fetch(target.url, {
    method: 'PUT',
    headers: { ...headers, ...target.headers },
    body: await openAsBlob(file, { type: mimeOf(file) }),
  })
  if (!res.ok) throw httpError(res.status, `The upload failed (${res.status})`)
  return studioCall(t, 'POST', workspace, `/files/${made.file.id}/done`)
}
