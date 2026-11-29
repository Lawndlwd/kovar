import { useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '../api'
import { useConfirm, useToast } from '../components/Dialog'
import { IconButton } from '../components/IconButton'
import { Select } from '../components/Select'
import { errorMessage } from '../helpers/format'
import { opencode } from '../helpers/opencodeClient'
import { t } from '../i18n/t'
import { IconPlus, IconTrash } from '../icons'

/** How many recent conversations the picker lists. */
const RECENT = 30

const modelKey = (m: { providerID: string; id: string }) => `${m.providerID}/${m.id}`

/**
 * Which conversation, model and agent: the workspace's recent conversations (a new one with +), and
 * the model and agent this one answers with, switched for it alone.
 */
export function ChatHeader({
  ws,
  directory,
  sessionId,
  onSession,
}: {
  ws: string
  directory: string | undefined
  /** null: a new conversation, not started yet. */
  sessionId: string | null
  onSession: (id: string | null) => void
}) {
  const client = opencode()
  const qc = useQueryClient()
  const toast = useToast()
  const location = directory ? { directory } : undefined
  const sessions = (
    useQuery({ queryKey: ['chat', ws, 'sessions'], queryFn: () => api.chatSessions(ws) }).data ?? []
  ).slice(0, RECENT)
  const session = useQuery({
    queryKey: ['chat', 'session', sessionId],
    enabled: sessionId !== null,
    queryFn: () => client.session.get({ sessionID: sessionId ?? '' }),
  }).data
  const models =
    useQuery({
      queryKey: ['chat', ws, 'models', directory],
      enabled: !!directory,
      queryFn: () => client.model.list({ location }),
      staleTime: 5 * 60_000,
    }).data?.data.filter((m) => m.enabled) ?? []
  // What the session answers with when it hasn't picked a model of its own.
  const fallback = useQuery({
    queryKey: ['chat', ws, 'defaultModel', directory],
    enabled: !!directory,
    queryFn: () => client.model.default({ location }),
    staleTime: 5 * 60_000,
  }).data?.data
  const agents =
    useQuery({
      queryKey: ['chat', ws, 'agents', directory],
      enabled: !!directory,
      queryFn: () => client.agent.list({ location }),
      staleTime: 5 * 60_000,
    }).data?.data.filter((a) => a.mode !== 'subagent' && !a.hidden) ?? []

  const refresh = () => qc.invalidateQueries({ queryKey: ['chat', 'session', sessionId] })
  const fail = (err: unknown) => toast(errorMessage(err), 'bad')
  const confirm = useConfirm()

  /** Deletes the open conversation (after asking), then shows a blank one. */
  const remove = async (id: string, title: string) => {
    const ok = await confirm({
      title: t('chat.chatHeader.deleteTitle', { title }),
      body: t('chat.chatHeader.deleteBody'),
      confirmLabel: t('chat.chatHeader.delete'),
      destructive: true,
    })
    if (!ok) return
    try {
      await api.deleteChatSession(ws, id)
      await qc.invalidateQueries({ queryKey: ['chat', ws, 'sessions'] })
      onSession(null)
      toast(t('chat.chatHeader.deleted'))
    } catch (err) {
      fail(err)
    }
  }

  // The one open may be a job's run, not in the person's own list.
  const current = sessions.some((s) => s.id === sessionId)
    ? sessions
    : [...(session ? [{ id: session.id, title: session.title ?? null }] : []), ...sessions]
  return (
    <div className="chat-head row g6">
      <Select
        compact
        searchable
        value={sessionId ?? undefined}
        placeholder={t('chat.chatHeader.untitled')}
        options={current.map((s) => ({ value: s.id, label: s.title || t('chat.chatHeader.untitled') }))}
        onChange={onSession}
        style={{ minWidth: 0, flex: '1 1 auto' }}
      />
      {/* A new conversation is only a blank page until its first message: nothing is made on the server. */}
      <IconButton
        small
        label={t('chat.chatHeader.newChat')}
        disabled={sessionId === null}
        onClick={() => onSession(null)}
      >
        <IconPlus size={12} />
      </IconButton>
      {/* Only the asker's own conversations can be deleted (a job's run opened here is the workspace's). */}
      {sessionId !== null && sessions.some((s) => s.id === sessionId) && (
        <IconButton
          small
          label={t('chat.chatHeader.deleteConversation')}
          onClick={() =>
            void remove(sessionId, current.find((s) => s.id === sessionId)?.title ?? t('chat.chatHeader.untitled'))
          }
        >
          <IconTrash size={12} />
        </IconButton>
      )}
      {sessionId !== null && models.length > 0 && (
        <Select
          compact
          searchable
          value={
            session?.model
              ? modelKey(session.model)
              : fallback
                ? modelKey({ providerID: fallback.providerID, id: fallback.modelID })
                : undefined
          }
          placeholder={t('chat.chatHeader.model')}
          options={models.map((m) => ({ value: modelKey({ providerID: m.providerID, id: m.modelID }), label: m.name }))}
          onChange={(key) => {
            const m = models.find((x) => modelKey({ providerID: x.providerID, id: x.modelID }) === key)
            if (m)
              void client.session
                .switchModel({ sessionID: sessionId, model: { id: m.modelID, providerID: m.providerID } })
                .then(refresh, fail)
          }}
          style={{ minWidth: 0, maxWidth: 180 }}
        />
      )}
      {sessionId !== null && agents.length > 1 && (
        <Select
          compact
          value={session?.agent}
          placeholder={t('chat.chatHeader.agent')}
          options={agents.map((a) => ({ value: a.id, label: a.name, hint: a.description }))}
          onChange={(agent) => void client.session.switchAgent({ sessionID: sessionId, agent }).then(refresh, fail)}
          style={{ minWidth: 0, maxWidth: 140 }}
        />
      )}
    </div>
  )
}
