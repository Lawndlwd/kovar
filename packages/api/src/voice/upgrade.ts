// The voice WebSocket, `/kovar/api/ws/<workspace>/voice`: upgrades that reach it already passed the
// request guard (host, Access, same origin, a session); this finds who is calling and in which
// workspace, then starts a call (call.ts). Ended agents' news goes into that person's open call, or
// is pushed to their phone when no call is open.
import type { IncomingMessage } from 'node:http'
import type { DatabaseSync } from 'node:sqlite'
import type { Duplex } from 'node:stream'

import { resolveWorkspace } from '@kovar/jobs'
import { type WebSocket, WebSocketServer } from 'ws'

import { type AgentHub, newsText } from './agents.js'
import { type Call, startCall } from './call.js'
import type { Connect } from './live.js'
import type { Caller } from './studio-tools.js'
import type { WebSearch } from './web-search.js'

const VOICE_PATH = /^\/kovar\/api\/ws\/([^/]+)\/voice$/

/** The workspace of a voice upgrade's path, or null when it isn't one. */
export function voiceWorkspace(url: string | undefined): string | null {
  const m = VOICE_PATH.exec(new URL(url ?? '/', 'http://x').pathname)
  return m?.[1] ? decodeURIComponent(m[1]) : null
}

const refuse = (socket: Duplex, status: number, text: string) => {
  socket.end(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\n\r\n`)
}

export type VoiceOptions = {
  db: DatabaseSync
  hub: AgentHub
  root: string
  /** The Gemini key, read when a call starts (so adding it to .env and restarting is enough). */
  key: () => string | undefined
  connect: (key: string) => Connect
  model: string
  voice?: string
  search?: boolean
  webSearch?: WebSearch
  callerOf: (req: IncomingMessage) => Promise<Caller | undefined>
}

export function voiceUpgrade(opts: VoiceOptions) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 })
  const calls = new Set<Call>()

  opts.hub.onEnd((a) => {
    if (a.told) return
    const call = [...calls].find((c) => c.owner === a.owner && c.workspace === a.workspace)
    if (call) {
      a.told = true
      call.news(newsText([a]))
    } else void opts.hub.pushNews(a)
  })

  async function handle(req: IncomingMessage, socket: Duplex, head: Buffer) {
    const name = voiceWorkspace(req.url)
    const caller = await opts.callerOf(req)
    if (!caller) {
      refuse(socket, 401, 'Sign in required')
      return
    }
    const ws = await resolveWorkspace(name ?? '', opts.root).catch(() => null)
    if (!ws) {
      refuse(socket, 404, 'Unknown workspace')
      return
    }
    const page = new URL(req.url ?? '/', 'http://x').searchParams.get('page') ?? ''
    wss.handleUpgrade(req, socket, head, (conn: WebSocket) => {
      const key = opts.key()
      if (!key) {
        conn.send(
          JSON.stringify({
            type: 'error',
            reason: 'key',
            message: 'The voice needs a Gemini key: add GEMINI_API_KEY to kovar’s .env and restart it.',
          }),
        )
        conn.close(1000, 'no key')
        return
      }
      const call = startCall(conn, {
        db: opts.db,
        hub: opts.hub,
        connect: opts.connect(key),
        model: opts.model,
        ...(opts.voice ? { voice: opts.voice } : {}),
        search: opts.search ?? false,
        ...(opts.webSearch ? { webSearch: opts.webSearch } : {}),
        caller,
        where: { workspace: ws.name, dir: ws.path, root: opts.root },
        page,
      })
      calls.add(call)
      conn.on('close', () => calls.delete(call))
    })
  }

  return (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    handle(req, socket, head).catch(() => socket.destroy())
  }
}
