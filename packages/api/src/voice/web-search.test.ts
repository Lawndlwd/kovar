import { setTimeout as wait } from 'node:timers/promises'

import type { SessionResult } from '@kovar/jobs'
import { describe, expect, it } from 'vitest'

import { createWebSearch, type SearchClient, searchPrompt, webSearchTool } from './web-search.js'

/** The parts of OpencodeClient a lookup uses, faked; `finish` ends a run the way opencode would. */
function fakeOpencode(opts: { knowsSearch?: boolean } = {}) {
  const sessions: Array<{ dir: string; title: string; agent?: string; model?: string }> = []
  const prompts: string[] = []
  const aborted: string[] = []
  const results = new Map<string, SessionResult>()
  const listeners = new Set<(e: { type?: string; sessionID?: string }) => void>()
  const client: SearchClient = {
    createSession: async (dir, title = '', o = {}) => {
      sessions.push({ dir, title, ...o })
      const id = `s${sessions.length}`
      // opencode accepts a session with an agent it doesn't know; its run then fails at once.
      if (o.agent === 'search' && opts.knowsSearch === false)
        results.set(id, { done: true, failed: true, text: '', error: 'Agent not found: "search"' })
      return id
    },
    promptAsync: async (_id, text) => {
      prompts.push(text)
    },
    sessionResult: async (id) => results.get(id) ?? { done: false, failed: false, text: '' },
    abort: async (id) => {
      aborted.push(id)
    },
    subscribe: (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
  const finish = (id: string, r: SessionResult) => {
    results.set(id, r)
    for (const l of listeners) l({ type: 'session.execution.completed', sessionID: id })
  }
  return { client, sessions, prompts, aborted, finish, listeners }
}

const tick = () => wait(5)

describe('web search', () => {
  it('runs the question with the lean search agent and answers as soon as the run ends', async () => {
    const oc = fakeOpencode()
    const search = createWebSearch(oc.client, { model: 'fast/mini', pollMs: 10_000 })
    const answer = search('/ws/Production', 'Who won the match last night?')
    await tick()
    expect(oc.sessions[0]).toMatchObject({ dir: '/ws/Production', agent: 'search', model: 'fast/mini' })
    expect(oc.prompts[0]).toContain('Question: Who won the match last night?')
    oc.finish('s1', { done: true, failed: false, text: 'Lyon won 2–1. Sources: L’Équipe' })
    await expect(answer).resolves.toBe('Lyon won 2–1. Sources: L’Équipe')
    expect(oc.listeners.size).toBe(0)
  })

  it('falls back to the usual agent while opencode has no search agent yet', async () => {
    const oc = fakeOpencode({ knowsSearch: false })
    const search = createWebSearch(oc.client, { fallbackAgent: 'job', pollMs: 10 })
    const answer = search('/ws', 'q')
    await wait(30)
    expect(oc.sessions.map((x) => x.agent)).toEqual(['search', 'job'])
    oc.finish('s2', { done: true, failed: false, text: 'ok' })
    await expect(answer).resolves.toBe('ok')
  })

  it('stops the run when the call cuts it off or it takes too long', async () => {
    const oc = fakeOpencode()
    const search = createWebSearch(oc.client, { timeoutMs: 30, pollMs: 10_000 })
    const ctl = new AbortController()
    const cut = search('/ws', 'q', ctl.signal)
    await tick()
    ctl.abort()
    await expect(cut).rejects.toThrow('stopped')
    await expect(search('/ws', 'q')).rejects.toThrow('too long')
    expect(oc.aborted).toEqual(['s1', 's2'])
  })

  it('tells the voice plainly when a lookup fails', async () => {
    const oc = fakeOpencode()
    const tool = webSearchTool(createWebSearch(oc.client, { pollMs: 10_000 }), '/ws')
    const out = tool.execute({ question: 'q' }, { signal: new AbortController().signal })
    await tick()
    oc.finish('s1', { done: true, failed: true, text: '', error: 'provider down' })
    await expect(out).resolves.toMatch(/^provider down\. Say plainly/)
  })

  it('asks for a short spoken answer with its sources and today’s date', () => {
    const p = searchPrompt('price of a Sony FX3', new Date('2026-11-29T10:00:00Z'))
    expect(p).toContain('Today is 2026-11-29')
    expect(p).toContain('Sources: ')
  })
})
