// The voice's quick web lookups, answered by kovar's own AI: one short opencode run per question with
// the "search" agent (ai-server/configure.mjs). That agent has only the web tools (no skills, studio
// tools or shell), so its prompt is small and it answers in seconds; a model of its own
// (KOVAR_SEARCH_MODEL, a fast one) makes it quicker still. The answer goes straight back to the call as
// the tool's result, unlike a background agent, whose report arrives later as news.
import { errorMessage } from '@kovar/jobs'
import { z } from 'zod'

import { askOnceWithFallback, type OnceClient } from '../helpers/ai-once.js'
import type { VoiceTool } from './tool.js'

/** The parts of kovar's opencode client a lookup uses. */
export type SearchClient = OnceClient

export type SearchOptions = {
  /** opencode agent for lookups; `fallbackAgent` runs it when opencode doesn't know that one yet. */
  agent?: string
  fallbackAgent?: string
  /** "provider/model" for lookups; opencode's default model when unset. */
  model?: string
  timeoutMs?: number
  pollMs?: number
  /** Records whose session a lookup's is (each person's AI sessions are theirs alone). */
  onSession?: (sessionId: string, owner: string, workspace: string) => void
}

/** Who a lookup is for. */
export type Asker = { owner: string; workspace: string }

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
 * over. Rejects when the run fails, takes longer than `timeoutMs` or `signal` aborts (the call cut it
 * off); the run is stopped then.
 */
export function createWebSearch(client: SearchClient, opts: SearchOptions = {}) {
  const timeoutMs = opts.timeoutMs ?? 60_000
  const pollMs = opts.pollMs ?? 1500

  return async function search(dir: string, question: string, signal?: AbortSignal, asker?: Asker): Promise<string> {
    const text = await askOnceWithFallback(
      client,
      {
        dir,
        title: `[voice] search: ${question.slice(0, 60)}`,
        prompt: searchPrompt(question, new Date()),
        agent: opts.agent ?? 'search',
        model: opts.model,
        timeoutMs,
        pollMs,
        signal,
        what: 'The lookup',
        onSession: asker ? (id) => opts.onSession?.(id, asker.owner, asker.workspace) : undefined,
      },
      opts.fallbackAgent,
    )
    return text.slice(0, ANSWER_MAX) || 'The lookup found nothing.'
  }
}

export type WebSearch = ReturnType<typeof createWebSearch>

/** The voice's `web_search` tool, looking things up from workspace folder `dir`. */
export function webSearchTool(search: WebSearch, dir: string, asker?: Asker): VoiceTool {
  return {
    name: 'web_search',
    slow: true,
    description:
      "Look something up on the web and get the answer back in seconds: news, facts, prices, dates, who or what something is, what's trending. Use it for any question that needs the web and one quick answer. question: the full question in their words, with every name and number they gave. For long research or work that makes something (a brief, hooks, a script), send an agent instead.",
    parameters: z.object({ question: z.string().min(1).max(1000) }),
    async execute(args, { signal }) {
      const { question } = z.object({ question: z.string() }).parse(args)
      try {
        return await search(dir, question, signal, asker)
      } catch (err) {
        return `${errorMessage(err)}. Say plainly that the lookup didn't work, and offer to send an agent instead.`
      }
    },
  }
}
