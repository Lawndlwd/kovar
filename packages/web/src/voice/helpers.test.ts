import { describe, expect, it } from 'vitest'

import { IDLE_VIEW, parseServerEvent, toolLabel, voiceReduce } from './helpers'

const run = (...events: string[]) =>
  events.reduce((v, text) => {
    const e = parseServerEvent(text)
    return e ? voiceReduce(v, e) : v
  }, IDLE_VIEW)

describe('the voice panel', () => {
  it('follows a turn: what they say, the tools, the reply', () => {
    const v = run(
      '{"type":"state","state":"listening"}',
      '{"type":"turn"}',
      '{"type":"caption","who":"user","text":"what is waiting","done":false}',
      '{"type":"tool","id":"1","name":"studio_overview","args":{}}',
      '{"type":"state","state":"thinking"}',
      '{"type":"toolEnd","id":"1","name":"studio_overview","ok":true}',
      '{"type":"caption","who":"kovar","text":"Two pieces wait.","done":true}',
      '{"type":"state","state":"speaking"}',
    )
    expect(v).toEqual({
      status: 'speaking',
      heard: 'what is waiting',
      said: 'Two pieces wait.',
      tools: [],
      error: null,
    })
  })

  it('a new turn clears what they said; cutting in goes back to listening', () => {
    const v = run(
      '{"type":"caption","who":"user","text":"old","done":true}',
      '{"type":"state","state":"speaking"}',
      '{"type":"interrupted"}',
      '{"type":"turn"}',
    )
    expect(v.status).toBe('listening')
    expect(v.heard).toBe('')
  })

  it('shows why a call ended', () => {
    expect(run('{"type":"error","reason":"key","message":"No key"}')).toMatchObject({
      status: 'closed',
      error: 'No key',
    })
    expect(run('{"type":"ended","reason":"silence"}').error).toMatch(/silence/)
  })

  it('ignores anything that is not one of its messages', () => {
    expect(parseServerEvent('not json')).toBeNull()
    expect(parseServerEvent('{"type":"state","state":"dancing"}')).toBeNull()
  })

  it('names tools in plain words', () => {
    expect(toolLabel('send_agent')).toBe('Starting an agent')
    expect(toolLabel('google_search')).toBe('google search')
  })
})
