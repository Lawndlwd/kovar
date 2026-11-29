import { setTimeout as wait } from 'node:timers/promises'

import { describe, expect, it } from 'vitest'

import { type ConnectParams, createLive, type LiveEvent, type LiveSession, reasonFor } from './live.js'

/** A fake Gemini Live: records every connect, and lets the test play server messages and closes. */
function fakeGemini() {
  const connects: ConnectParams[] = []
  const sent: Array<Record<string, unknown>> = []
  const responses: unknown[] = []
  let closed = 0
  const connect = async (params: ConnectParams): Promise<LiveSession> => {
    connects.push(params)
    return {
      close: () => {
        closed++
      },
      sendRealtimeInput: (m) => sent.push(m),
      sendToolResponse: (m) => responses.push(m),
    }
  }
  const last = () => connects.at(-1)?.callbacks
  return {
    connect,
    connects,
    sent,
    responses,
    closed: () => closed,
    say: (m: Parameters<ConnectParams['callbacks']['onmessage']>[0]) => last()?.onmessage(m),
    drop: (e: { code?: number; reason?: string }) => last()?.onclose(e),
  }
}

function call() {
  const g = fakeGemini()
  const events: LiveEvent[] = []
  const live = createLive({
    emit: (e) => events.push(e),
    connect: g.connect,
    model: 'gemini-3.8-live',
    systemInstruction: () => 'be kovar',
    tools: () => [{ functionDeclarations: [] }],
  })
  return { g, events, live, states: () => events.flatMap((e) => (e.type === 'state' ? [e.state] : [])) }
}

const flush = () => wait(0)

describe('createLive', () => {
  it('connects with captions, compression, resumption and voice detection on, then listens', async () => {
    const { g, live, states } = call()
    await live.start()
    expect(states()).toEqual(['connecting', 'listening'])
    const cfg = g.connects[0]?.config
    expect(cfg).toMatchObject({
      responseModalities: ['AUDIO'],
      systemInstruction: 'be kovar',
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      contextWindowCompression: { slidingWindow: {} },
      sessionResumption: {},
      realtimeInputConfig: { automaticActivityDetection: { disabled: false } },
    })
  })

  it('streams one reply: the turn, captions, audio, then everything closed at turnComplete', async () => {
    const { g, live, events, states } = call()
    await live.start()
    g.say({ serverContent: { inputTranscription: { text: 'what is ' } } })
    g.say({ serverContent: { inputTranscription: { text: 'waiting?' } } })
    g.say({
      serverContent: {
        outputTranscription: { text: 'Two pieces.' },
        modelTurn: { parts: [{ inlineData: { data: 'AAAA', mimeType: 'audio/pcm;rate=24000' } }] },
      },
    })
    g.say({ serverContent: { turnComplete: true } })
    expect(events.filter((e) => e.type === 'turn')).toHaveLength(1)
    expect(events).toContainEqual({ type: 'caption', who: 'user', text: 'what is waiting?', done: true })
    expect(events).toContainEqual({ type: 'caption', who: 'kovar', text: 'Two pieces.', done: true })
    expect(events).toContainEqual({ type: 'audio', id: 'live-0', rate: 24000, pcm: 'AAAA' })
    expect(events).toContainEqual({ type: 'audioEnd', id: 'live-0' })
    expect(states().slice(-2)).toEqual(['speaking', 'listening'])
  })

  it('cutting in says interrupted and goes back to listening', async () => {
    const { g, live, events } = call()
    await live.start()
    g.say({ serverContent: { modelTurn: { parts: [{ inlineData: { data: 'AA', mimeType: 'audio/pcm' } }] } } })
    g.say({ serverContent: { interrupted: true } })
    expect(events).toContainEqual({ type: 'interrupted' })
    expect(live.state).toBe('listening')
  })

  it('a goAway reconnects with the last resumption handle', async () => {
    const { g, live } = call()
    await live.start()
    g.say({ sessionResumptionUpdate: { resumable: true, newHandle: 'h1' } })
    g.say({ goAway: { timeLeft: '10s' } })
    await flush()
    expect(g.connects).toHaveLength(2)
    expect(g.connects[1]?.config).toMatchObject({ sessionResumption: { handle: 'h1' } })
    expect(live.state).toBe('listening')
  })

  it('a drop without a handle ends the call; a bad key says so', async () => {
    const a = call()
    await a.live.start()
    a.g.drop({ code: 1006 })
    expect(a.events).toContainEqual(expect.objectContaining({ type: 'error', reason: 'dropped' }))
    expect(a.live.state).toBe('closed')

    const b = call()
    await b.live.start()
    b.g.drop({ code: 1007, reason: 'API key not valid' })
    expect(b.events).toContainEqual(expect.objectContaining({ type: 'error', reason: 'key' }))
  })

  it('gives up after three drops in a row with nothing heard', async () => {
    const { g, live, events } = call()
    await live.start()
    g.say({ sessionResumptionUpdate: { resumable: true, newHandle: 'h' } })
    for (let i = 0; i < 4; i++) {
      g.drop({ code: 1011 })
      await flush()
    }
    expect(events).toContainEqual(expect.objectContaining({ type: 'error', reason: 'dropped' }))
    expect(g.connects).toHaveLength(4)
  })

  it('sends mic audio as 16 kHz PCM and nothing after hanging up', async () => {
    const { g, live } = call()
    await live.start()
    live.pushAudio('AQI=')
    live.stop()
    live.pushAudio('AQI=')
    expect(g.sent).toEqual([{ audio: { data: 'AQI=', mimeType: 'audio/pcm;rate=16000' } }])
    expect(live.state).toBe('closed')
  })

  it('reads a bad key or the quota from an error text', () => {
    expect(reasonFor('PERMISSION_DENIED: API key not valid')).toBe('key')
    expect(reasonFor('RESOURCE_EXHAUSTED: quota')).toBe('quota')
    expect(reasonFor('socket hang up')).toBeNull()
  })
})
