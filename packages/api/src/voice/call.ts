// One voice call over one browser WebSocket: the browser sends its mic (binary 16 kHz PCM16 frames) and
// small JSON messages; this sends back the voice, captions, tool tags and "open this page". The Gemini
// Live socket and its key stay here (live.ts); tools run here as the person on the call.
import type { DatabaseSync } from 'node:sqlite'

import { StudioStore } from '@kovar/db'
import { buildMemoryPrompt } from '@kovar/jobs'
import type { RawData, WebSocket } from 'ws'
import { z } from 'zod'

import { type AgentHub, agentTools } from './agents.js'
import { type BrainEvent, createLiveBrain } from './live-brain.js'
import type { Connect } from './live.js'
import { studioContext, voicePrompt } from './prompt.js'
import { type Caller, studioTools, type Where } from './studio-tools.js'
import { type WebSearch, webSearchTool } from './web-search.js'

/** Two minutes with nothing said ends the call. */
const SILENCE_MS = 2 * 60_000

const ClientMessage = z.discriminatedUnion('type', [
  z.object({ type: z.literal('page'), path: z.string().max(500) }),
  z.object({ type: z.literal('hangup') }),
])

const bufferOf = (data: RawData): Buffer =>
  Buffer.isBuffer(data) ? data : Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data)

export type CallOptions = {
  db: DatabaseSync
  hub: AgentHub
  connect: Connect
  model: string
  voice?: string
  search?: boolean
  /** Quick web lookups through kovar's AI (web-search.ts); left out while Gemini's Google Search is on. */
  webSearch?: WebSearch
  caller: Caller
  where: Where
  page: string
  silenceMs?: number
}

export type Call = { owner: string; workspace: string; news(text: string): void; close(): void }

export function startCall(socket: WebSocket, opts: CallOptions): Call {
  const { db, hub, caller, where } = opts
  const studios = new StudioStore(db)
  let page = opts.page
  let lastWords = ''
  let lastActivity = Date.now()
  let closed = false

  const send = (m: Record<string, unknown>) => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(m))
  }
  const open = (path: string) => send({ type: 'open', path })

  const tools = () => [
    ...studioTools(db, caller, where, open),
    ...agentTools(hub, { owner: caller.id, workspace: where.workspace, dir: where.dir }, () => lastWords),
    ...(opts.webSearch && !opts.search
      ? [webSearchTool(opts.webSearch, where.dir, { owner: caller.id, workspace: where.workspace })]
      : []),
  ]
  // Built once per connect (a reconnect gets fresh context); the memory prompt is read before each one.
  let memory = ''
  const refreshMemory = async () => {
    memory = await buildMemoryPrompt({ root: where.root, wsPath: where.dir }).catch(() => '')
  }
  const system = () =>
    voicePrompt({
      userName: caller.name,
      workspace: where.workspace,
      page,
      now: new Date(),
      studio: studioContext(studios.config(where.workspace)),
      memory,
      agents: hub
        .list(caller.id, where.workspace)
        .slice(0, 8)
        .map((a) => `- ${a.id} "${a.title}": ${a.state}${a.outcome ? ` · ${a.outcome}` : ''}`)
        .join('\n'),
    })

  const brain = createLiveBrain({
    connect: opts.connect,
    model: opts.model,
    ...(opts.voice ? { voice: opts.voice } : {}),
    search: opts.search ?? false,
    tools,
    system,
    emit: (e: BrainEvent) => {
      if (e.type === 'caption' && e.who === 'user') {
        lastActivity = Date.now()
        if (e.done) lastWords = e.text
      }
      if (e.type === 'state' && e.state !== 'listening') lastActivity = Date.now()
      send(e)
      // The person sees why on the call; the log keeps it too, or a failing voice leaves no trace.
      if (e.type === 'error')
        console.error(
          JSON.stringify({
            level: 'error',
            area: 'voice',
            reason: e.reason,
            message: e.message,
            workspace: where.workspace,
          }),
        )
      if (e.type === 'error' || (e.type === 'state' && e.state === 'closed')) finish()
    },
  })

  const silence = setInterval(() => {
    if (brain.state === 'listening' && Date.now() - lastActivity > (opts.silenceMs ?? SILENCE_MS)) {
      send({ type: 'ended', reason: 'silence' })
      finish()
    }
  }, 5_000)
  silence.unref()

  function finish() {
    if (closed) return
    closed = true
    clearInterval(silence)
    brain.stop()
    if (socket.readyState === socket.OPEN) socket.close(1000, 'call ended')
  }

  socket.on('message', (data: RawData, isBinary: boolean) => {
    const buf = bufferOf(data)
    if (isBinary) {
      brain.pushAudio(buf.toString('base64'))
      return
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(buf.toString('utf8'))
    } catch {
      return
    }
    const m = ClientMessage.safeParse(parsed)
    if (!m.success) return
    if (m.data.type === 'page') page = m.data.path
    else finish()
  })
  socket.on('close', finish)
  socket.on('error', finish)

  void (async () => {
    await refreshMemory()
    // The browser may have hung up while the memory was read.
    if (socket.readyState === socket.OPEN) await brain.start()
  })()

  return {
    owner: caller.id,
    workspace: where.workspace,
    news: (text) => brain.news(text),
    close: finish,
  }
}
