import { type Credentials, readCredentials } from './credentials.js'
import { httpError, parseJson } from './errors.js'
import { readCliSettings } from './settings.js'

// How an agent outside kovar (Claude Code on a computer) reaches it: its public address with a
// token, and the Cloudflare Access service token when Access is in front. The token is a studio key
// (KOVAR_URL + KOVAR_AGENT_KEY) when one is set, else the sign-in of `kovar login`.

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/** Where kovar is and what every request carries. */
export type Remote = { url: string; headers: Record<string, string> }

const accessHeaders = (access: { clientId: string; clientSecret: string } | undefined): Record<string, string> =>
  access ? { 'CF-Access-Client-Id': access.clientId, 'CF-Access-Client-Secret': access.clientSecret } : {}

/**
 * Whether this process works with the sign-in of `kovar login`: only the `kovar` command turns it
 * on. kovar's own AI runs the same tools on the server, where a sign-in file left by someone must
 * never replace its internal port.
 */
let signedIn = false

/** For the `kovar` command: work with the sign-in of `kovar login`. */
export function useSignIn(): void {
  signedIn = true
}

/** The address and headers of an agent working from outside kovar; undefined inside kovar (or signed out). */
export function remote(): Remote | undefined {
  const s = readCliSettings()
  if (s.key) return { url: s.key.url, headers: { Authorization: `Bearer ${s.key.key}`, ...accessHeaders(s.access) } }
  if (!signedIn) return undefined
  const c = readCredentials(s.credentials)
  return c ? signedInRemote(c) : undefined
}

/** Where a sign-in of `kovar login` reaches kovar, with its token. */
export function signedInRemote(c: Credentials): Remote {
  return {
    url: c.url,
    headers: { Authorization: `Bearer ${c.token}`, ...accessHeaders(c.access ?? readCliSettings().access) },
  }
}

/** Like `remote`, but signed out is an error that says how to sign in. */
export function needRemote(): Remote {
  const r = remote()
  if (!r) throw httpError(401, 'Not signed in to kovar: run `kovar login <address>` in a terminal')
  return r
}

const errorOf = (body: unknown, status: number) => {
  const e = typeof body === 'object' && body !== null ? Reflect.get(body, 'error') : undefined
  return httpError(status, typeof e === 'string' ? e : `kovar answered ${status}`)
}

/** Calls kovar's API (`/kovar/api/…`) at `r`; its JSON answer, or an error with kovar's message. */
export async function remoteCall(r: Remote, method: Method, apiPath: string, body?: unknown): Promise<unknown> {
  const res = await fetch(`${r.url}/kovar/api${apiPath}`, {
    method,
    headers: { ...r.headers, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const text = await res.text()
  const parsed = text ? parseJson(text) : null
  if (!res.ok) throw errorOf(parsed, res.status)
  return parsed
}
