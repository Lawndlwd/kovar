// One Gemini Live call: speech to speech over one open socket, held by this server so the key never
// reaches the browser. Mic audio goes in as 16 kHz PCM, the voice comes back as 24 kHz PCM, and
// Gemini's own voice activity detection decides when the user has stopped and when they cut in.
// A call outlives Google's connection limit: the server hands out resumption handles, and a goAway
// or a drop reconnects with the last good one (at most RETRIES times in a row with nothing heard).
// The mechanics follow EricTechPro/jarvis (live.mjs); the code is kovar's own.
//
// What happens is reported through emit():
//   {type:'state', state}            connecting | listening | thinking | speaking | closed
//   {type:'turn'}                    the user's new turn: the first words heard after the last reply
//   {type:'audio', id, rate, pcm}    a chunk of the voice (base64 PCM16 mono); one id per reply
//   {type:'audioEnd', id}            that reply's audio is all here
//   {type:'caption', who, text, done}  who: user | kovar; text is the whole turn so far
//   {type:'interrupted'}             the user cut in: stop playback now
//   {type:'toolCall', calls}         [{id, name, args}]; answer with respond()
//   {type:'toolCancel', ids}         Gemini dropped those calls (the user cut in): abort them
//   {type:'error', reason, message}  reason: key | quota | network | dropped; the call is over

import { errorMessage } from '@kovar/jobs'

const LIVE_IN_RATE = 16000
const LIVE_OUT_RATE = 24000
/** Reconnects in a row with nothing heard back before giving up. */
const RETRIES = 3

type LiveState = 'connecting' | 'listening' | 'thinking' | 'speaking' | 'closed'
type LiveErrorReason = 'key' | 'quota' | 'network' | 'dropped'
export type ToolCall = { id: string; name: string; args: Record<string, unknown> }
export type FunctionResponse = { id: string; name: string; response: Record<string, unknown> }

export type LiveEvent =
  | { type: 'state'; state: LiveState }
  | { type: 'turn' }
  | { type: 'audio'; id: string; rate: number; pcm: string }
  | { type: 'audioEnd'; id: string }
  | { type: 'caption'; who: 'user' | 'kovar'; text: string; done: boolean }
  | { type: 'interrupted' }
  | { type: 'toolCall'; calls: ToolCall[] }
  | { type: 'toolCancel'; ids: string[] }
  | { type: 'error'; reason: LiveErrorReason; message: string }

/** The parts of a Live server message this call reads (the SDK's LiveServerMessage has the same shape). */
type LiveMessage = {
  sessionResumptionUpdate?: { resumable?: boolean; newHandle?: string }
  goAway?: unknown
  toolCall?: { functionCalls?: Array<{ id?: string; name?: string; args?: Record<string, unknown> }> }
  toolCallCancellation?: { ids?: string[] }
  serverContent?: {
    interrupted?: boolean
    turnComplete?: boolean
    inputTranscription?: { text?: string }
    outputTranscription?: { text?: string }
    modelTurn?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> }
  }
}

/** The open socket, as the SDK's live Session has it. */
export type LiveSession = {
  close(): void
  sendRealtimeInput(input: Record<string, unknown>): void
  sendToolResponse(input: { functionResponses: FunctionResponse[] }): void
}

export type ConnectParams = {
  model: string
  config: Record<string, unknown>
  callbacks: {
    onmessage: (m: LiveMessage) => void
    onerror: (e: unknown) => void
    onclose: (e: { code?: number; reason?: string }) => void
  }
}
export type Connect = (params: ConnectParams) => Promise<LiveSession>

/** Why a close or an error happened, when it says so: a bad key or the quota. */
export function reasonFor(s = ''): 'key' | 'quota' | null {
  if (/api[ _-]?key|permission[ _-]?denied|unauthori[sz]ed|response: 40[13]\b/i.test(s)) return 'key'
  if (/quota|resource[ _-]?exhausted|rate[ -]?limit/i.test(s)) return 'quota'
  return null
}

export type LiveOptions = {
  emit: (e: LiveEvent) => void
  connect: Connect
  model: string
  voice?: string
  /** Read on every connect, so a reconnect gets fresh context. */
  systemInstruction: () => string
  tools?: () => unknown[]
}

export type Live = {
  readonly state: LiveState
  start(): Promise<void>
  stop(): void
  /** Mic audio: 16 kHz 16-bit mono PCM, base64. */
  pushAudio(pcm: string): void
  /** A line of text for the model to take in and answer (a background agent's news). */
  pushNote(text: string): void
  /** Tool results, with the ids from toolCall. */
  respond(functionResponses: FunctionResponse[]): void
}

export function createLive({ emit, connect, model, voice, systemInstruction, tools }: LiveOptions): Live {
  let session: LiveSession | null = null
  let gen = 0
  let handle: string | null = null
  let stopped = true
  let tries = 0
  let turn = 0
  let audioOut = false
  let heard = ''
  let said = ''
  // The next words heard start a new turn of theirs.
  let userTurn = true
  let state: LiveState = 'closed'

  const setState = (s: LiveState) => {
    if (state === s) return
    state = s
    emit({ type: 'state', state: s })
  }
  // Hangs up: the session is closed and anything still arriving from it is ignored.
  const hangUp = () => {
    stopped = true
    gen++
    try {
      session?.close()
    } catch {
      // already closed
    }
    session = null
  }
  const fail = (reason: LiveErrorReason, message: string) => {
    hangUp()
    emit({ type: 'error', reason, message: message || reason })
    setState('closed')
  }
  const endTurn = () => {
    if (heard) emit({ type: 'caption', who: 'user', text: heard, done: true })
    if (said) emit({ type: 'caption', who: 'kovar', text: said, done: true })
    if (audioOut) emit({ type: 'audioEnd', id: `live-${turn}` })
    heard = said = ''
    audioOut = false
    turn++
    userTurn = true
  }

  const config = () => {
    const t = tools?.()
    return {
      responseModalities: ['AUDIO'],
      ...(voice ? { speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } : {}),
      systemInstruction: systemInstruction(),
      ...(t ? { tools: t } : {}),
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      contextWindowCompression: { slidingWindow: {} },
      sessionResumption: handle ? { handle } : {},
      realtimeInputConfig: { automaticActivityDetection: { disabled: false } },
    }
  }

  function onMessage(m: LiveMessage) {
    tries = 0
    const upd = m.sessionResumptionUpdate
    if (upd?.resumable && upd.newHandle) handle = upd.newHandle
    if (m.goAway) {
      if (handle) void open(true)
      return
    }
    const c = m.serverContent
    if (userTurn && c?.inputTranscription?.text) {
      userTurn = false
      emit({ type: 'turn' })
    }
    if (m.toolCall) {
      setState('thinking')
      emit({
        type: 'toolCall',
        calls: (m.toolCall.functionCalls ?? []).map((f) => ({
          id: f.id ?? '',
          name: f.name ?? '',
          args: f.args ?? {},
        })),
      })
    }
    if (m.toolCallCancellation) emit({ type: 'toolCancel', ids: m.toolCallCancellation.ids ?? [] })
    if (!c) return
    if (c.interrupted) {
      emit({ type: 'interrupted' })
      audioOut = false
      said = ''
      turn++
      setState('listening')
    }
    if (c.inputTranscription?.text) {
      heard += c.inputTranscription.text
      emit({ type: 'caption', who: 'user', text: heard, done: false })
    }
    for (const p of c.modelTurn?.parts ?? []) {
      const d = p.inlineData
      if (!d?.data || !(d.mimeType ?? '').startsWith('audio/')) continue
      audioOut = true
      setState('speaking')
      const rate = Number(/rate=(\d+)/.exec(d.mimeType ?? '')?.[1]) || LIVE_OUT_RATE
      emit({ type: 'audio', id: `live-${turn}`, rate, pcm: d.data })
    }
    // Thinking starts with the first output that isn't already the voice (or a tool call), never while they talk.
    if (state === 'listening' && (c.modelTurn?.parts?.length || c.outputTranscription?.text)) setState('thinking')
    if (c.outputTranscription?.text) {
      said += c.outputTranscription.text
      emit({ type: 'caption', who: 'kovar', text: said, done: false })
    }
    if (c.turnComplete) {
      endTurn()
      setState('listening')
    }
  }

  function onClose(e: { code?: number; reason?: string }) {
    const why = reasonFor(e.reason)
    if (why) return fail(why, e.reason ?? why)
    if (!handle) return fail('dropped', e.reason || `The voice call closed (code ${e.code ?? '?'})`)
    void open(true)
  }

  // Opens a connection (a resumption when resuming); the one before it, if any, is hung up and ignored.
  async function open(resuming: boolean): Promise<void> {
    if (resuming && ++tries > RETRIES) return fail('dropped', 'The voice call kept dropping')
    const g = ++gen
    const old = session
    // Until connect() returns, a failure comes back as its error, not as a close.
    let ready = false
    session = null
    try {
      old?.close()
    } catch {
      // already closed
    }
    if (!resuming) setState('connecting')
    try {
      const s = await connect({
        model,
        config: config(),
        callbacks: {
          onmessage: (m) => {
            if (g === gen && !stopped) onMessage(m)
          },
          // A close always follows an error; that's where it's handled.
          onerror: () => {},
          onclose: (e) => {
            if (ready && g === gen && !stopped) onClose(e)
          },
        },
      })
      if (g !== gen || stopped) {
        try {
          s.close()
        } catch {
          // already closed
        }
        return
      }
      session = s
      ready = true
      setState('listening')
    } catch (err) {
      if (g !== gen || stopped) return
      const message = errorMessage(err)
      fail(reasonFor(message) ?? 'network', message)
    }
  }

  const send = (fn: (s: LiveSession) => void) => {
    if (session && !stopped) fn(session)
  }

  return {
    get state() {
      return state
    },
    async start() {
      if (!stopped) return
      stopped = false
      handle = null
      tries = 0
      userTurn = true
      await open(false)
    },
    stop() {
      if (stopped) return
      hangUp()
      setState('closed')
    },
    pushAudio(pcm) {
      send((s) => s.sendRealtimeInput({ audio: { data: pcm, mimeType: `audio/pcm;rate=${LIVE_IN_RATE}` } }))
    },
    pushNote(text) {
      send((s) => s.sendRealtimeInput({ text }))
    },
    respond(functionResponses) {
      send((s) => s.sendToolResponse({ functionResponses }))
    },
  }
}
