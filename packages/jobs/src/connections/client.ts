import { httpError } from '../errors.js'
import { parseJson } from '../helpers/json.js'
import { readSettings } from '../settings.js'

// How the MCP tools reach kovar's own data: through the api's internal port. This process (inside
// opencode, next to the AI) never opens the database nor sees a token of Google, Slack or Telegram,
// only what the api chooses to answer. Writes act as a named user and follow that user's rules.

/** Defaults to the api of `pnpm dev` on this machine. */
export const internalBaseUrl = () => readSettings().internal.url

type Query = Record<string, string | undefined>

type CallOptions = {
  query?: Query
  body?: unknown
  /** The user the call acts for: the api applies their memberships and ownership. */
  actAs?: string
}

/** Calls an internal route; the answer is passed on to the AI as-is. */
export async function internalCall(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  route: string,
  opts: CallOptions = {},
): Promise<unknown> {
  const token = readSettings().internal.token
  if (!token) throw httpError(503, 'The AI cannot reach kovar: KOVAR_INTERNAL_TOKEN is missing on the AI server')
  const params = new URLSearchParams(Object.entries(opts.query ?? {}).flatMap(([k, v]) => (v ? [[k, v]] : [])))
  const qs = params.size ? `?${params}` : ''
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
  if (opts.actAs) headers['x-kovar-act-as'] = opts.actAs
  if (opts.body !== undefined) headers['content-type'] = 'application/json'
  const res = await fetch(`${internalBaseUrl()}/internal${route}${qs}`, {
    method,
    headers,
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  })
  const text = await res.text()
  const body = text ? parseJson(text) : null
  if (!res.ok) {
    const error = typeof body === 'object' && body !== null ? Reflect.get(body, 'error') : undefined
    throw httpError(res.status, typeof error === 'string' ? error : `kovar api answered ${res.status}`)
  }
  return body
}
