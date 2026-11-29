import type { ThreadMessageLike } from '@assistant-ui/react'
import type {
  SessionMessageAssistant,
  SessionMessageInfo,
  SessionMessageUser,
  SessionReasoningDelta,
  SessionTextDelta,
} from '@opencode/client'

// The chat's messages as opencode keeps them, turned into what assistant-ui draws. opencode writes an
// assistant message per step (a reply, then a tool call, then the next reply…): a turn's steps read
// as one answer, so consecutive assistant messages are drawn as one.

type Shown = SessionMessageUser | SessionMessageAssistant
type Part = Exclude<ThreadMessageLike['content'], string>[number]

const isShown = (m: SessionMessageInfo): m is Shown => m.type === 'user' || m.type === 'assistant'

/** A tool's output, as text (files are named). */
function toolResult(tool: Extract<SessionMessageAssistant['content'][number], { type: 'tool' }>): string | undefined {
  const { state } = tool
  if (state.status === 'completed' || state.status === 'error') {
    const content = (state.content ?? []).map((c) => (c.type === 'text' ? c.text : (c.name ?? c.uri))).join('\n')
    return state.status === 'error' ? [state.error.message, content].filter(Boolean).join('\n') : content
  }
  return undefined
}

function partsOf(m: SessionMessageAssistant): Part[] {
  return m.content.flatMap((c): Part[] => {
    if (c.type === 'text') return c.text ? [{ type: 'text', text: c.text }] : []
    if (c.type === 'reasoning') return c.text.trim() ? [{ type: 'reasoning', text: c.text }] : []
    const input = c.state.status === 'streaming' ? {} : c.state.input
    const result = toolResult(c)
    return [
      {
        type: 'tool-call',
        toolCallId: c.id,
        toolName: c.name,
        args: input,
        ...(result === undefined ? {} : { result }),
        isError: c.state.status === 'error',
      },
    ]
  })
}

/** How a turn of assistant messages ended: still writing, failed, stopped or done. */
function statusOf(turn: SessionMessageAssistant[]): ThreadMessageLike['status'] {
  const last = turn.at(-1)
  if (!last?.time.completed) return { type: 'running' }
  if (last.error) return { type: 'incomplete', reason: 'error', error: last.error.message }
  if (last.finish === 'length') return { type: 'incomplete', reason: 'length' }
  return { type: 'complete', reason: 'stop' }
}

/** opencode's messages (oldest first) as assistant-ui messages. */
export function toThread(messages: readonly SessionMessageInfo[]): ThreadMessageLike[] {
  const out: ThreadMessageLike[] = []
  let turn: SessionMessageAssistant[] = []
  const flush = () => {
    const first = turn[0]
    if (first)
      out.push({
        id: first.id,
        role: 'assistant',
        createdAt: new Date(first.time.created),
        content: turn.flatMap(partsOf),
        status: statusOf(turn),
      })
    turn = []
  }
  for (const m of messages.filter(isShown)) {
    if (m.type === 'assistant') {
      turn.push(m)
      continue
    }
    flush()
    out.push({ id: m.id, role: 'user', createdAt: new Date(m.time.created), content: [{ type: 'text', text: m.text }] })
  }
  flush()
  return out
}

const blankAssistant = (id: string, created: number): SessionMessageAssistant => ({
  id,
  type: 'assistant',
  time: { created },
  agent: '',
  model: { id: '', providerID: '' },
  content: [],
})

/**
 * A streamed piece of text or reasoning, written into its message: `ordinal` is its place in the
 * message's content. A message the list doesn't have yet is started.
 */
export function applyDelta(
  messages: readonly SessionMessageInfo[],
  event: SessionTextDelta | SessionReasoningDelta,
): SessionMessageInfo[] {
  const { assistantMessageID: id, ordinal, delta } = event.data
  const kind = event.type === 'session.text.delta' ? 'text' : 'reasoning'
  const found = messages.find((m) => m.id === id)
  const message = found?.type === 'assistant' ? found : blankAssistant(id, event.created)
  const content = [...message.content]
  // Parts before this one that haven't arrived yet hold their place, empty.
  while (content.length < ordinal) content.push({ type: kind, text: '' })
  const at = content[ordinal]
  if (at === undefined) content.push({ type: kind, text: delta })
  else if (at.type === kind) content[ordinal] = { ...at, text: at.text + delta }
  const next: SessionMessageAssistant = { ...message, content }
  return found ? messages.map((m) => (m.id === id ? next : m)) : [...messages, next]
}

/**
 * The list as the server sends it, keeping text streamed after the server read it: where the
 * server's text is the start of ours, ours is newer.
 */
export function mergeFetched(
  local: readonly SessionMessageInfo[],
  fetched: readonly SessionMessageInfo[],
): SessionMessageInfo[] {
  return fetched.map((m) => {
    const mine = local.find((x) => x.id === m.id)
    if (m.type !== 'assistant' || mine?.type !== 'assistant') return m
    return {
      ...m,
      content: m.content.map((c, i) => {
        const ours = mine.content[i]
        if ((c.type === 'text' || c.type === 'reasoning') && ours?.type === c.type && ours.text.startsWith(c.text))
          return { ...c, text: ours.text }
        return c
      }),
    }
  })
}
