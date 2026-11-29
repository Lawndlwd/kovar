import { setTimeout as wait } from 'node:timers/promises'

import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { type BrainEvent, createLiveBrain } from './live-brain.js'
import type { ConnectParams, FunctionResponse, LiveSession } from './live.js'
import { liveDeclarations, type VoiceTool } from './tool.js'

function setup(tools: VoiceTool[]) {
  let cb: ConnectParams['callbacks'] | undefined
  let config: Record<string, unknown> = {}
  const responses: FunctionResponse[][] = []
  const notes: string[] = []
  const events: BrainEvent[] = []
  const brain = createLiveBrain({
    connect: async (p): Promise<LiveSession> => {
      cb = p.callbacks
      config = p.config
      return {
        close: () => {},
        sendRealtimeInput: (m) => {
          if (typeof m.text === 'string') notes.push(m.text)
        },
        sendToolResponse: (m) => responses.push(m.functionResponses),
      }
    },
    model: 'm',
    tools: () => tools,
    system: () => 'kovar',
    emit: (e) => events.push(e),
  })
  return { brain, responses, notes, events, say: (m: object) => cb?.onmessage(m), config: () => config }
}

const tick = () => wait(5)

const quick: VoiceTool = {
  name: 'studio_overview',
  description: 'overview',
  parameters: z.object({}),
  execute: async () => 'two pieces',
}

describe('createLiveBrain', () => {
  it('declares slow tools as non-blocking and adds the call guidance; Google Search only when asked', async () => {
    const slow: VoiceTool = { ...quick, name: 'send_agent', slow: true }
    const s = setup([quick, slow])
    await s.brain.start()
    const declared = s.config().tools as Array<{ functionDeclarations?: Array<Record<string, unknown>> }>
    expect(declared).toHaveLength(1)
    expect(declared[0]?.functionDeclarations?.map((d) => [d.name, d.behavior])).toEqual([
      ['studio_overview', undefined],
      ['send_agent', 'NON_BLOCKING'],
    ])
    expect(String(s.config().systemInstruction)).toMatch(/^kovar\n\nYou're in a live voice call/)
    expect(liveDeclarations([quick], true).at(-1)).toEqual({ googleSearch: {} })
  })

  it('answers quick and slow calls of one turn in separate responses', async () => {
    let release: (() => void) | undefined
    const slow: VoiceTool = {
      ...quick,
      name: 'send_agent',
      slow: true,
      execute: () =>
        new Promise((resolve) => {
          release = () => resolve('started a1')
        }),
    }
    const s = setup([quick, slow])
    await s.brain.start()
    s.say({
      toolCall: {
        functionCalls: [
          { id: '1', name: 'studio_overview', args: {} },
          { id: '2', name: 'send_agent', args: {} },
        ],
      },
    })
    await tick()
    expect(s.responses).toEqual([[{ id: '1', name: 'studio_overview', response: { output: 'two pieces' } }]])
    release?.()
    await tick()
    expect(s.responses[1]).toEqual([{ id: '2', name: 'send_agent', response: { output: 'started a1' } }])
  })

  it('a call the user cut in on is aborted and gets no answer', async () => {
    let aborted = false
    const slow: VoiceTool = {
      ...quick,
      name: 'send_agent',
      slow: true,
      execute: (_a, { signal }) =>
        new Promise((resolve) => {
          signal.addEventListener('abort', () => {
            aborted = true
            resolve('late')
          })
        }),
    }
    const s = setup([slow])
    await s.brain.start()
    s.say({ toolCall: { functionCalls: [{ id: '9', name: 'send_agent', args: {} }] } })
    s.say({ toolCallCancellation: { ids: ['9'] } })
    await tick()
    expect(aborted).toBe(true)
    expect(s.responses).toEqual([])
    expect(s.events).toContainEqual({ type: 'toolEnd', id: '9', name: 'send_agent', ok: false })
  })

  it('a failing or unknown tool answers with its error', async () => {
    const s = setup([{ ...quick, execute: () => Promise.reject(new Error('not a studio')) }])
    await s.brain.start()
    s.say({
      toolCall: {
        functionCalls: [
          { id: '1', name: 'studio_overview' },
          { id: '2', name: 'nope' },
        ],
      },
    })
    await tick()
    const [r] = s.responses
    expect(r?.[0]?.response).toEqual({ error: 'not a studio' })
    expect(String(r?.[1]?.response.error)).toMatch(/no tool "nope"/)
  })

  it("holds an agent's news while it speaks and passes it on once the call is quiet", async () => {
    const s = setup([quick])
    await s.brain.start()
    s.say({ serverContent: { modelTurn: { parts: [{ inlineData: { data: 'AA', mimeType: 'audio/pcm' } }] } } })
    s.brain.news('a1 is done')
    expect(s.notes).toEqual([])
    s.say({ serverContent: { turnComplete: true } })
    expect(s.notes).toEqual(['a1 is done'])
  })
})
