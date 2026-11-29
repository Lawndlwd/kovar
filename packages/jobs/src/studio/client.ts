import { openAsBlob } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'

import { internalBaseUrl, internalCall } from '../connections/client.js'
import { httpError } from '../errors.js'
import { parseJson } from '../helpers/json.js'
import { readSettings } from '../settings.js'

// How agents reach a studio. Two ways, same routes and rules (an agent reads, writes pieces and
// comments, records numbers; approving, posting and settings stay with people):
//   - inside kovar (opencode's AI): the api's internal port, as the agent "ai";
//   - anywhere else (Claude Code on a Mac): the public address with a key made in Studio settings ›
//     Agents: KOVAR_URL + KOVAR_AGENT_KEY (+ CF_ACCESS_CLIENT_ID/SECRET behind Cloudflare Access).

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/** The public address and key, when this agent works from outside kovar. */
function outside(): { url: string; headers: Record<string, string> } | undefined {
  const agent = readSettings().agent
  if (!agent) return undefined
  const headers: Record<string, string> = { Authorization: `Bearer ${agent.key}` }
  if (agent.access)
    Object.assign(headers, {
      'CF-Access-Client-Id': agent.access.clientId,
      'CF-Access-Client-Secret': agent.access.clientSecret,
    })
  return { url: agent.url, headers }
}

/** A studio is named after its workspace; a path (the current project) means its folder's name. */
export const studioName = (workspace: string) => (path.isAbsolute(workspace) ? path.basename(workspace) : workspace)

const errorOf = (body: unknown, status: number) => {
  const e = typeof body === 'object' && body !== null ? Reflect.get(body, 'error') : undefined
  return httpError(status, typeof e === 'string' ? e : `kovar answered ${status}`)
}

/** Calls a studio route (`/pieces`, `/pieces/<id>/comments`…) of `workspace`'s studio. */
export async function studioCall(method: Method, workspace: string, route: string, body?: unknown): Promise<unknown> {
  const ws = encodeURIComponent(studioName(workspace))
  const out = outside()
  if (!out) return internalCall(method, `/ws/${ws}/studio${route}`, body === undefined ? {} : { body })
  const res = await fetch(`${out.url}/kovar/api/ws/${ws}/studio${route}`, {
    method,
    headers: { ...out.headers, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const text = await res.text()
  const parsed = text ? parseJson(text) : null
  if (!res.ok) throw errorOf(parsed, res.status)
  return parsed
}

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
export async function studioUpload(workspace: string, file: string, pieceId?: string): Promise<unknown> {
  const st = await stat(file)
  if (!st.isFile()) throw httpError(400, `${file} is not a file`)
  const made = await studioCall('POST', workspace, '/files', {
    name: path.basename(file),
    mime: mimeOf(file),
    size: st.size,
    ...(pieceId ? { pieceId } : {}),
  })
  if (!isUpload(made)) throw httpError(502, 'kovar gave no upload address')
  const { url, headers } = made.upload
  // An address on kovar itself (no bucket) is relative, and wants the same key as any call.
  const out = outside()
  const absolute = /^https?:\/\//.test(url)
  const target = absolute ? url : out ? `${out.url}${url}` : `${internalBaseUrl()}${url}`
  const auth: Record<string, string> = absolute
    ? {}
    : out
      ? out.headers
      : { Authorization: `Bearer ${readSettings().internal.token ?? ''}` }
  // A file-backed blob: read as it is sent (videos can be gigabytes), with its length, which a
  // bucket wants.
  const res = await fetch(target, {
    method: 'PUT',
    headers: { ...headers, ...auth },
    body: await openAsBlob(file, { type: mimeOf(file) }),
  })
  if (!res.ok) throw httpError(res.status, `The upload failed (${res.status})`)
  return studioCall('POST', workspace, `/files/${made.file.id}/done`)
}
