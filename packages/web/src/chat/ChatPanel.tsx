import { AssistantRuntimeProvider, useExternalStoreRuntime } from '@assistant-ui/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { api } from '../api'
import { useToast } from '../components/Dialog'
import { sendToSession } from '../helpers/chatSend'
import { toThread } from '../helpers/chatThread'
import { errorMessage } from '../helpers/format'
import { opencode } from '../helpers/opencodeClient'
import { useChatSession } from '../hooks/useChatSession'
import { ChatComposer } from './ChatComposer'
import { ChatForm } from './ChatForm'
import { ChatHeader } from './ChatHeader'
import { ChatPermission } from './ChatPermission'
import { ChatThread } from './ChatThread'

/**
 * kovar's chat with its AI: one opencode session of the workspace, drawn with assistant-ui and fed
 * by our own bridge (useChatSession), so it speaks the app's language and looks like the app.
 * Keyed by the session: switching conversations starts it fresh.
 */
export function ChatPanel({
  ws,
  sessionId,
  onSession,
}: {
  ws: string
  /** null: a new conversation, created on the AI server with its first message. */
  sessionId: string | null
  onSession: (id: string | null) => void
}) {
  // A new conversation's first message, shown while its session is being made.
  const [starting, setStarting] = useState<string | null>(null)
  const toast = useToast()
  const directory = useQuery({ queryKey: ['chat', ws, 'location'], queryFn: () => api.chatLocation(ws) }).data
    ?.directory
  const commands =
    useQuery({
      queryKey: ['chat', ws, 'commands', directory],
      enabled: !!directory,
      queryFn: () => opencode().command.list({ location: { directory } }),
      staleTime: 5 * 60_000,
    }).data?.data ?? []
  const names = commands.map((c) => c.name)
  const qc = useQueryClient()
  const chat = useChatSession(
    sessionId,
    names,
    // A first answer names the conversation, and a run may change its model or agent.
    () => {
      void qc.invalidateQueries({ queryKey: ['chat', ws, 'sessions'] })
      if (sessionId) void qc.invalidateQueries({ queryKey: ['chat', 'session', sessionId] })
    },
  )
  /** The first message of a new conversation: only now does it exist on the AI server, as the asker's. */
  const start = async (text: string) => {
    setStarting(text)
    try {
      const { id } = await api.createChatSession(ws)
      await sendToSession(id, text, names)
      void qc.invalidateQueries({ queryKey: ['chat', ws, 'sessions'] })
      onSession(id)
    } catch (err) {
      setStarting(null)
      toast(errorMessage(err), 'bad')
    }
  }

  const runtime = useExternalStoreRuntime({
    messages:
      starting === null
        ? toThread(chat.messages)
        : [{ id: 'starting', role: 'user', content: [{ type: 'text', text: starting }] }],
    convertMessage: (m) => m,
    isRunning: chat.running || starting !== null,
    isLoading: chat.loading,
    onNew: async (message) => {
      const text = message.content
        .flatMap((p) => (p.type === 'text' ? [p.text] : []))
        .join('\n')
        .trim()
      if (!text) return
      if (sessionId === null) await start(text)
      else await chat.send(text)
    },
    onCancel: chat.stop,
  })

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div className="chat col">
        <ChatHeader ws={ws} directory={directory} sessionId={sessionId} onSession={onSession} />
        <ChatThread />
        {chat.error && (
          <p className="chat-error small" role="alert">
            {chat.error}
          </p>
        )}
        {chat.permissions.map((p) => (
          <ChatPermission key={p.id} request={p} onAnswer={(d) => void chat.answerPermission(p.id, d)} />
        ))}
        {chat.forms.map((f) => (
          <ChatForm
            key={f.id}
            form={f}
            onSubmit={(answer) => void chat.answerForm(f.id, answer)}
            onCancel={() => void chat.cancelForm(f.id)}
          />
        ))}
        <ChatComposer commands={commands} />
      </div>
    </AssistantRuntimeProvider>
  )
}
