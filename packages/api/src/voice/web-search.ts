// The voice's quick web lookups, answered by kovar's own AI: one short opencode run per question with
// the "search" agent (ai-server/configure.mjs). That agent has only the web tools (no skills, studio
// tools or shell), so its prompt is small and it answers in seconds; a model of its own
// (KOVAR_SEARCH_MODEL, a fast one) makes it quicker still. The answer goes straight back to the call as
// the tool's result, unlike a background agent, whose report arrives later as news.
import { errorMessage, type OpencodeClient } from '@kovar/jobs'
import { z } from 'zod'

import type { VoiceTool } from './tool.js'

/** The parts of kovar's opencode client a lookup uses. */
export type SearchClient = Pick<
  OpencodeClient,
  'createSession' | 'promptAsync' | 'sessionResult' | 'abort' | 'subscribe'
>

export type SearchOptions = {
  /** opencode agent for lookups; `fallbackAgent` runs it when opencode doesn't know that one yet. */
  agent?: string
  fallbackAgent?: string
  /** "provider/model" for lookups; opencode's default model when unset. */
  model?: string
  timeoutMs?: number
  pollMs?: number
}

/** The longest answer handed back to the voice. */
const ANSWER_MAX = 2000

/** What the search agent is asked, around their question. */
export function searchPrompt(question: string, today: Date): string {
  return [
    `Look this up on the web now and answer it. Today is ${today.toISOString().slice(0, 10)}.`,
    '',
    `Question: ${question}`,
    '',
    'Search first; open a page only when the results do not already answer it, two pages at most.',
    'Answer in two to four short, plain sentences with the facts, names, numbers and dates that matter, then one last line "Sources: " with the site names (no links).',
    'No markdown, lists or links: your answer is read aloud. If you could not find it, say so in one sentence.',
  ].join('\n')
}

/**
 * A web lookup: runs `question` in workspace folder `dir` and resolves with the answer once the run is
 * over (watched through opencode's events, with polling as the fallback). Rejects when the run fails,
 * takes longer than `timeoutMs` or `signal` aborts (the call cut it off); the run is stopped then.
 */
export function createWebSearch(client: SearchClient, opts: SearchOptions = {}) {
  const agent = opts.agent ?? 'search'
  const timeoutMs = opts.timeoutMs ?? 60_000
  const pollMs = opts.pollMs ?? 1500

  /** One run of `question` with opencode agent `name`. */
  async function run(dir: string, question: string, name: string, signal?: AbortSignal): Promise<string> {
    const sessionId = await client.createSession(dir, `[voice] search: ${question.slice(0, 60)}`, {
      agent: name,
      ...(opts.model ? { model: opts.model } : {}),
    })
    return new Promise<string>((resolve, reject) => {
      let over = false
      let checking = false
      const stopEvents = client.subscribe((e) => {
        if (
          e.sessionID === sessionId &&
          e.type?.startsWith('session.execution.') &&
          e.type !== 'session.execution.started'
        )
          void check()
      })
      const poll = setInterval(() => void check(), pollMs)
      const timeout = setTimeout(() => fail(new Error('The lookup took too long')), timeoutMs)
      const onAbort = () => fail(new Error('The lookup was stopped'))
      signal?.addEventListener('abort', onAbort, { once: true })

      // Read through a function after an await: the run may have ended meanwhile.
      const isOver = () => over
      function finish() {
        over = true
        stopEvents()
        clearInterval(poll)
        clearTimeout(timeout)
        signal?.removeEventListener('abort', onAbort)
      }
      function fail(err: Error) {
        if (over) return
        finish()
        void client.abort(sessionId)
        reject(err)
      }
      async function check() {
        if (over || checking) return
        checking = true
        try {
          const res = await client.sessionResult(sessionId)
          if (isOver() || !res.done) return
          finish()
          if (res.failed) reject(new Error(res.error ?? 'The lookup failed'))
          else resolve(res.text.slice(0, ANSWER_MAX) || 'The lookup found nothing.')
        } catch {
          // the next event or poll tries again
        } finally {
          checking = false
        }
      }

      client.promptAsync(sessionId, searchPrompt(question, new Date())).catch((err: unknown) => {
        fail(new Error(`The lookup didn't start: ${errorMessage(err)}`, { cause: err }))
      })
    })
  }

  return async function search(dir: string, question: string, signal?: AbortSignal): Promise<string> {
    try {
      return await run(dir, question, agent, signal)
    } catch (err) {
      // opencode not restarted since the search agent was added: its run fails at once with "Agent not
      // found". The usual agent does it then, slower.
      if (!opts.fallbackAgent || !/agent not found/i.test(errorMessage(err)) || signal?.aborted) throw err
      return run(dir, question, opts.fallbackAgent, signal)
    }
  }
}

export type WebSearch = ReturnType<typeof createWebSearch>

/** The voice's `web_search` tool, looking things up from workspace folder `dir`. */
export function webSearchTool(search: WebSearch, dir: string): VoiceTool {
  return {
    name: 'web_search',
    slow: true,
    description:
      "Look something up on the web and get the answer back in seconds: news, facts, prices, dates, who or what something is, what's trending. Use it for any question that needs the web and one quick answer. question: the full question in their words, with every name and number they gave. For long research or work that makes something (a brief, hooks, a script), send an agent instead.",
    parameters: z.object({ question: z.string().min(1).max(1000) }),
    async execute(args, { signal }) {
      const { question } = z.object({ question: z.string() }).parse(args)
      try {
        return await search(dir, question, signal)
      } catch (err) {
        return `${errorMessage(err)}. Say plainly that the lookup didn't work, and offer to send an agent instead.`
      }
    },
  }
}
