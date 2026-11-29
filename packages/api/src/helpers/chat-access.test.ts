import { Readable } from 'node:stream'
import { text } from 'node:stream/consumers'

import { describe, expect, it } from 'vitest'

import { chatRequest, eventSessionIds, filterEventStream } from './chat-access.js'

describe('chatRequest', () => {
  it("lets anyone read the server's lists", () => {
    for (const p of ['/api/info', '/api/model', '/api/model/default', '/api/agent', '/api/command'])
      expect(chatRequest('GET', p)).toEqual({ kind: 'global' })
    expect(chatRequest('POST', '/api/model')).toEqual({ kind: 'denied' })
  })

  it('ties every session path to its session', () => {
    expect(chatRequest('GET', '/api/session/ses_1/message')).toEqual({ kind: 'session', sessionId: 'ses_1' })
    expect(chatRequest('POST', '/api/session/ses_1/prompt')).toMatchObject({ kind: 'session', sessionId: 'ses_1' })
    expect(chatRequest('DELETE', '/api/session/ses_1/form/f1')).toMatchObject({ kind: 'session' })
  })

  it('refuses listing, creating and everything the chat does not use', () => {
    expect(chatRequest('GET', '/api/session')).toEqual({ kind: 'denied' })
    expect(chatRequest('POST', '/api/session')).toEqual({ kind: 'denied' })
    // Deleting goes through kovar, which forgets the conversation too.
    expect(chatRequest('DELETE', '/api/session/ses_1')).toEqual({ kind: 'denied' })
    expect(chatRequest('GET', '/api/session/active')).toEqual({ kind: 'denied' })
    expect(chatRequest('GET', '/api/permission/request')).toEqual({ kind: 'denied' })
    expect(chatRequest('GET', '/api/fs/read/etc')).toEqual({ kind: 'denied' })
    expect(chatRequest('POST', '/api/shell')).toEqual({ kind: 'denied' })
  })

  it('follows the event stream', () => {
    expect(chatRequest('GET', '/api/event')).toEqual({ kind: 'events' })
  })
})

describe('eventSessionIds', () => {
  it('finds the session an event is about, wherever it sits', () => {
    expect(eventSessionIds({ type: 'session.text.delta', data: { sessionID: 's1', delta: 'x' } })).toEqual(['s1'])
    expect(eventSessionIds({ type: 'form.created', data: { form: { sessionID: 's2' } } })).toEqual(['s2'])
    expect(eventSessionIds({ type: 'session.created', data: { info: { id: 's3' } } })).toEqual(['s3'])
    expect(eventSessionIds({ type: 'model.updated', data: {} })).toEqual([])
  })
})

describe('filterEventStream', () => {
  it("drops events of someone else's sessions, keeping the rest in order", async () => {
    const frames = [
      ': keepalive\n\n',
      `data: ${JSON.stringify({ type: 'session.text.delta', data: { sessionID: 'mine', delta: 'a' } })}\n\n`,
      `data: ${JSON.stringify({ type: 'session.text.delta', data: { sessionID: 'theirs', delta: 'secret' } })}\n\n`,
      `event: x\ndata: ${JSON.stringify({ type: 'model.updated', data: {} })}\n\n`,
    ]
    // Split mid-frame, as a network would.
    const raw = frames.join('')
    const chunks = [raw.slice(0, 40), raw.slice(40, 130), raw.slice(130)]
    const out = await text(Readable.from(chunks).pipe(filterEventStream((id) => id !== 'theirs')))
    expect(out).toContain('mine')
    expect(out).not.toContain('secret')
    expect(out).toContain(': keepalive')
    expect(out).toContain('model.updated')
  })
})
