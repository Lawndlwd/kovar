import type { SessionMessageInfo } from '@opencode/client'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { sendToSession } from '../helpers/chatSend'
import { applyDelta, mergeFetched } from '../helpers/chatThread'
import { errorMessage } from '../helpers/format'
import { opencode } from '../helpers/opencodeClient'
import type { ChatActions, ChatSessionState } from '../types/chat'

/** The events a chat listens to; anything else on the stream isn't about a conversation. */
const EVENTS = [
  'session.text.delta',
  'session.text.ended',
  'session.reasoning.delta',
  'session.reasoning.ended',
  'session.tool.input.started',
  'session.tool.input.ended',
  'session.tool.called',
  'session.tool.progress',
  'session.tool.success',
  'session.tool.failed',
  'session.step.started',
  'session.step.ended',
  'session.step.failed',
  'session.inbox.delivered',
  'session.synthetic',
  'session.compaction.ended',
  'session.revert.committed',
  'session.status',
  'session.idle',
  'session.execution.started',
  'session.execution.succeeded',
  'session.execution.failed',
  'session.execution.interrupted',
  'permission.asked',
  'permission.replied',
  'form.created',
  'form.replied',
  'form.cancelled',
] as const

/** How many recent messages a session opens with. */
const PAGE = 200
/** Waits before re-reading the list after an event, so a burst of them is one read. */
const SETTLE_MS = 120
/** Waits before listening again after the stream broke. */
const RECONNECT_MS = 2000

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const id = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      clearTimeout(id)
      resolve()
    })
  })

/**
 * One opencode session, live: its messages (streamed text written in as it comes), whether the AI
 * is working, and the permission questions and forms waiting for an answer. The panel is keyed by
 * the session, so a new one starts fresh.
 */
export function useChatSession(
  /** null: a new conversation, not on the AI server yet (nothing to read or follow). */
  sessionId: string | null,
  commands: readonly string[],
  /** Called when a run ends: the session's title, model or agent may have changed. */
  onRunEnded: () => void,
): ChatSessionState & ChatActions {
  const [state, setState] = useState<ChatSessionState>({
    messages: [],
    running: false,
    permissions: [],
    forms: [],
    loading: sessionId !== null,
    error: null,
  })
  const messages = useRef<SessionMessageInfo[]>([])
  const runEnded = useEffectEvent(onRunEnded)

  // The AI server is an outside system: read the session, then follow its event stream until the
  // panel closes, reading again whenever the stream had to reconnect.
  useEffect(() => {
    if (sessionId === null) return
    const ctl = new AbortController()
    /** Read through a call: the loop's own check would otherwise look settled to the type checker. */
    const stopped = () => ctl.signal.aborted
    const client = opencode()
    const set = (patch: Partial<ChatSessionState>) => setState((s) => ({ ...s, ...patch }))
    const setMessages = (next: SessionMessageInfo[]) => {
      messages.current = next
      set({ messages: next })
    }

    const read = async () => {
      try {
        const [list, session, asked, forms] = await Promise.all([
          client.message.list({ sessionID: sessionId, order: 'desc', limit: PAGE }, { signal: ctl.signal }),
          client.session.get({ sessionID: sessionId }, { signal: ctl.signal }),
          client.permission.list({ sessionID: sessionId }, { signal: ctl.signal }),
          client.session.form.list({ sessionID: sessionId }, { signal: ctl.signal }),
        ])
        if (ctl.signal.aborted) return
        const busy = session.time.busy !== undefined && (session.time.idle ?? 0) < session.time.busy
        setMessages(mergeFetched(messages.current, list.data.toReversed()))
        set({ running: busy, permissions: asked, forms, loading: false, error: null })
      } catch (err) {
        if (!ctl.signal.aborted) set({ loading: false, error: errorMessage(err) })
      }
    }

    let timer: ReturnType<typeof setTimeout> | undefined
    const settle = () => {
      clearTimeout(timer)
      timer = setTimeout(() => void read(), SETTLE_MS)
    }

    const listen = async () => {
      while (!ctl.signal.aborted) {
        try {
          for await (const e of client.event.subscribe({ types: EVENTS, signal: ctl.signal })) {
            if (e.type === 'server.connected') {
              void read()
              continue
            }
            const sid = e.type === 'form.created' ? e.data.form.sessionID : e.data.sessionID
            if (sid !== sessionId) continue
            switch (e.type) {
              case 'session.text.delta':
              case 'session.reasoning.delta':
                setMessages(applyDelta(messages.current, e))
                break
              case 'session.status':
                set({ running: e.data.status.type !== 'idle' })
                break
              case 'session.execution.started':
                set({ running: true })
                break
              case 'session.idle':
              case 'session.execution.succeeded':
              case 'session.execution.failed':
              case 'session.execution.interrupted':
                set({ running: false })
                settle()
                runEnded()
                break
              case 'permission.asked':
                setState((s) => ({
                  ...s,
                  permissions: [...s.permissions.filter((p) => p.id !== e.data.id), e.data],
                }))
                break
              case 'permission.replied':
                setState((s) => ({ ...s, permissions: s.permissions.filter((p) => p.id !== e.data.requestID) }))
                break
              case 'form.created':
                setState((s) => ({ ...s, forms: [...s.forms.filter((f) => f.id !== e.data.form.id), e.data.form] }))
                break
              case 'form.replied':
              case 'form.cancelled':
                setState((s) => ({ ...s, forms: s.forms.filter((f) => f.id !== e.data.id) }))
                break
              // Everything else changes the messages: read them again once the burst is over.
              case 'session.text.ended':
              case 'session.reasoning.ended':
              case 'session.tool.input.started':
              case 'session.tool.input.ended':
              case 'session.tool.called':
              case 'session.tool.progress':
              case 'session.tool.success':
              case 'session.tool.failed':
              case 'session.step.started':
              case 'session.step.ended':
              case 'session.step.failed':
              case 'session.inbox.delivered':
              case 'session.synthetic':
              case 'session.compaction.ended':
              case 'session.revert.committed':
                settle()
                break
            }
          }
        } catch (err) {
          if (!stopped()) set({ error: errorMessage(err) })
        }
        await sleep(RECONNECT_MS, ctl.signal)
      }
    }

    void read()
    void listen()
    return () => {
      clearTimeout(timer)
      ctl.abort()
    }
  }, [sessionId])

  const fail = (err: unknown) => setState((s) => ({ ...s, error: errorMessage(err) }))

  return {
    ...state,
    send: async (text) => {
      if (sessionId === null) return
      try {
        setState((s) => ({ ...s, running: true, error: null }))
        await sendToSession(sessionId, text, commands)
      } catch (err) {
        setState((s) => ({ ...s, running: false }))
        fail(err)
      }
    },
    stop: async () => {
      if (sessionId === null) return
      await opencode().session.interrupt({ sessionID: sessionId }).catch(fail)
    },
    answerPermission: async (id, decision) => {
      if (sessionId === null) return
      await opencode().permission.reply({ sessionID: sessionId, requestID: id, decision }).catch(fail)
    },
    answerForm: async (id, answer) => {
      if (sessionId === null) return
      await opencode().session.form.reply({ sessionID: sessionId, formID: id, answer }).catch(fail)
    },
    cancelForm: async (id) => {
      if (sessionId === null) return
      await opencode().session.form.cancel({ sessionID: sessionId, formID: id }).catch(fail)
    },
  }
}
