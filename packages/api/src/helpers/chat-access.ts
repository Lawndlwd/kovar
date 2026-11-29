import { Transform } from 'node:stream'

// What a person may reach on the AI server through kovar. Each chat session belongs to the person
// who opened it (ChatSessionStore): no one else can read it, write to it or follow it live. Only
// what the chat needs is forwarded; everything else on opencode's API is refused.

/** A forwarded request, as the gate sees it. */
export type ChatRequest =
  /** The server's own lists (models, agents, commands) and its info: anyone signed in. */
  | { kind: 'global' }
  /** The live event stream: filtered to the person's sessions. */
  | { kind: 'events' }
  /** Something about one session: its owner only. */
  | { kind: 'session'; sessionId: string }
  /** Anything else: refused. */
  | { kind: 'denied' }

const GLOBAL = new Set(['/api/info', '/api/model', '/api/model/default', '/api/agent', '/api/command'])

/** How the gate treats `method path` (path without the query). */
export function chatRequest(method: string, path: string): ChatRequest {
  if (method === 'GET' && GLOBAL.has(path)) return { kind: 'global' }
  if (method === 'GET' && path === '/api/event') return { kind: 'events' }
  const session = /^\/api\/session\/([^/]+)(\/.*)?$/.exec(path)
  if (session?.[1]) {
    const sessionId = decodeURIComponent(session[1])
    // Listing every session and opening new ones go through kovar (chat-routes), which knows who asks.
    if (sessionId === 'active') return { kind: 'denied' }
    // Deleting a conversation goes through kovar too, which forgets it as well (chat-routes).
    if (method === 'DELETE' && session[2] === undefined) return { kind: 'denied' }
    return { kind: 'session', sessionId }
  }
  return { kind: 'denied' }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** The sessions an event is about (none for the server's own events). */
export function eventSessionIds(event: unknown): string[] {
  if (!isRecord(event) || !isRecord(event.data)) return []
  const { data } = event
  const ids = new Set<string>()
  const add = (v: unknown) => {
    if (typeof v === 'string' && v) ids.add(v)
  }
  add(data.sessionID)
  if (isRecord(data.form)) add(data.form.sessionID)
  if (isRecord(data.info)) add(data.info.id)
  if (isRecord(data.session)) add(data.session.id)
  if (typeof event.type === 'string' && event.type.startsWith('session.') && !data.sessionID) add(data.id)
  return [...ids]
}

/**
 * An event stream (Server-Sent Events) with only the events `visible` allows: an event about a
 * session someone else owns is dropped; the server's own events and keepalives pass.
 */
export function filterEventStream(visible: (sessionId: string) => boolean): Transform {
  let buffer = ''
  const keep = (block: string) => {
    const data = block
      .split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trimStart())
      .join('\n')
    if (!data) return true
    try {
      return eventSessionIds(JSON.parse(data)).every(visible)
    } catch {
      // Not JSON: never ours to judge, and never a session's content.
      return true
    }
  }
  return new Transform({
    transform(chunk: Buffer, _enc, done) {
      buffer += chunk.toString('utf8').replaceAll('\r\n', '\n')
      const blocks = buffer.split('\n\n')
      buffer = blocks.pop() ?? ''
      done(
        null,
        blocks
          .filter(keep)
          .map((b) => `${b}\n\n`)
          .join(''),
      )
    },
    flush(done) {
      done(null, buffer && keep(buffer) ? buffer : '')
    },
  })
}
