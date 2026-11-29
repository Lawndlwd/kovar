import type { SessionMessageAssistant, SessionMessageInfo, SessionMessageUser } from '@opencode/client'
import { describe, expect, it } from 'vitest'

import { applyDelta, mergeFetched, toThread } from './chatThread'

const user = (id: string, text: string): SessionMessageUser => ({ id, type: 'user', text, time: { created: 1 } })

const assistant = (
  id: string,
  content: SessionMessageAssistant['content'],
  done = true,
  extra: Partial<SessionMessageAssistant> = {},
): SessionMessageAssistant => ({
  id,
  type: 'assistant',
  agent: 'build',
  model: { id: 'm', providerID: 'p' },
  time: { created: 2, ...(done ? { completed: 3 } : {}) },
  content,
  ...extra,
})

const delta = (type: 'session.text.delta' | 'session.reasoning.delta', id: string, ordinal: number, text: string) => ({
  id: 'e',
  created: 5,
  type,
  data: { sessionID: 's', assistantMessageID: id, ordinal, delta: text },
})

describe('toThread', () => {
  it('leaves out thinking the model reported without its text', () => {
    const thread = toThread([
      user('u1', 'hi'),
      assistant('a1', [
        { type: 'reasoning', text: '  ' },
        { type: 'text', text: 'Hello' },
      ]),
    ])
    expect(thread[1]?.content).toEqual([{ type: 'text', text: 'Hello' }])
  })

  it('draws a turn of assistant steps as one answer, tools included', () => {
    const thread = toThread([
      user('u1', 'list files'),
      assistant('a1', [
        { type: 'reasoning', text: 'look' },
        {
          type: 'tool',
          id: 't1',
          name: 'bash',
          time: { created: 2 },
          state: { status: 'completed', input: { command: 'ls' }, content: [{ type: 'text', text: 'a.md' }] },
        },
      ]),
      assistant('a2', [{ type: 'text', text: 'There is a.md' }]),
    ])
    expect(thread.map((m) => [m.id, m.role])).toEqual([
      ['u1', 'user'],
      ['a1', 'assistant'],
    ])
    expect(thread[1]?.content).toEqual([
      { type: 'reasoning', text: 'look' },
      {
        type: 'tool-call',
        toolCallId: 't1',
        toolName: 'bash',
        args: { command: 'ls' },
        result: 'a.md',
        isError: false,
      },
      { type: 'text', text: 'There is a.md' },
    ])
    expect(thread[1]?.status).toEqual({ type: 'complete', reason: 'stop' })
  })

  it('says a turn is still running, or how it failed', () => {
    expect(toThread([assistant('a', [{ type: 'text', text: 'Hel' }], false)])[0]?.status).toEqual({ type: 'running' })
    const failed = assistant('a', [], true, { error: { type: 'provider', message: 'Out of credits' } })
    expect(toThread([failed])[0]?.status).toEqual({ type: 'incomplete', reason: 'error', error: 'Out of credits' })
  })

  it('reads a failed tool as an error with its message', () => {
    const [m] = toThread([
      assistant('a', [
        {
          type: 'tool',
          id: 't',
          name: 'read',
          time: { created: 1 },
          state: { status: 'error', input: {}, error: { type: 'fs', message: 'No such file' } },
        },
      ]),
    ])
    expect(m?.content).toEqual([
      { type: 'tool-call', toolCallId: 't', toolName: 'read', args: {}, result: 'No such file', isError: true },
    ])
  })

  it('leaves out what is not a message (model switches, idle marks)', () => {
    const other: SessionMessageInfo = { id: 'x', type: 'idle', time: { created: 1 }, outcome: 'succeeded' }
    expect(toThread([user('u', 'hi'), other]).map((m) => m.id)).toEqual(['u'])
  })
})

describe('applyDelta', () => {
  it('starts a message the list does not have, then writes into it', () => {
    let list: SessionMessageInfo[] = [user('u', 'hi')]
    list = applyDelta(list, delta('session.text.delta', 'a', 0, 'Hel'))
    list = applyDelta(list, delta('session.text.delta', 'a', 0, 'lo'))
    list = applyDelta(list, delta('session.reasoning.delta', 'a', 1, 'hm'))
    expect(list[1]).toMatchObject({
      id: 'a',
      type: 'assistant',
      content: [
        { type: 'text', text: 'Hello' },
        { type: 'reasoning', text: 'hm' },
      ],
    })
  })
})

describe('mergeFetched', () => {
  it('keeps text streamed after the server read it', () => {
    const local = [assistant('a', [{ type: 'text', text: 'Hello wor' }], false)]
    const fetched = [assistant('a', [{ type: 'text', text: 'Hello' }], false)]
    expect(mergeFetched(local, fetched)[0]).toMatchObject({ content: [{ type: 'text', text: 'Hello wor' }] })
  })

  it("takes the server's text when it differs", () => {
    const local = [assistant('a', [{ type: 'text', text: 'Draft' }])]
    const fetched = [assistant('a', [{ type: 'text', text: 'Final answer' }])]
    expect(mergeFetched(local, fetched)[0]).toMatchObject({ content: [{ type: 'text', text: 'Final answer' }] })
  })
})
