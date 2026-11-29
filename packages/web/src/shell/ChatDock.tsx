import { lazy, Suspense, useState } from 'react'

import { Loading } from '../components/Loading'
import { loadChunk } from '../helpers/chunks'
import { sessionUrl } from '../helpers/urls'
import { t } from '../i18n/t'
import {
  IconAgents,
  IconCollapseDock,
  IconCross,
  IconExpand,
  IconMemory,
  IconPieces,
  IconPopout,
  IconRuns,
  IconSettings,
  IconSpark,
} from '../icons'
import type { DockMode, ViewContext } from '../types/shell'

// The chat and its libraries load the first time it opens, not with the app.
const ChatPanel = lazy(() => loadChunk(() => import('../chat/ChatPanel').then((m) => ({ default: m.ChatPanel }))))

const CTX_ICON = {
  jobs: <IconRuns size={12} />,
  opencode: <IconAgents size={12} />,
  memory: <IconMemory size={12} />,
  settings: <IconSettings size={12} />,
  studio: <IconPieces size={12} />,
}

/**
 * The AI dock: kovar's chat (chat/ChatPanel) with the workspace's current conversation. Rail = 52px
 * strip; split = resizable column; full = replaces Main. The chat mounts once opened and stays, so a
 * reply keeps streaming while the dock is folded away.
 */
export function ChatDock({
  ws,
  mode,
  width,
  sessionId,
  onSession,
  view,
  onOpen,
  onFull,
  onCollapse,
}: {
  ws: string
  mode: DockMode
  width: string
  /** The conversation shown: null for a new one (started by its first message), undefined while checking. */
  sessionId: string | null | undefined
  onSession: (id: string | null) => void
  view: ViewContext | null
  onOpen: () => void
  onFull: () => void
  onCollapse: () => void
}) {
  const [hiddenCtx, setHiddenCtx] = useState<string | null>(null)
  // Mounted the first time the dock opens, then kept (hidden in the rail).
  const [opened, setOpened] = useState(mode !== 'rail')
  if (!opened && mode !== 'rail') setOpened(true)
  const ctxKey = view ? `${view.kind}:${view.label}` : null
  const showCtx = view && hiddenCtx !== ctxKey

  return (
    <>
      <section
        className={`dock${mode === 'rail' ? ' hidden' : ''}${mode === 'full' ? ' full' : ''}`}
        style={mode === 'split' ? { width, flexShrink: 0 } : undefined}
        aria-label={t('shell.chatDock.aiChat')}
      >
        <div className="dock-h">
          <span className="av av-ai">
            <IconSpark size={11} />
          </span>
          <span className="mono">{t('shell.chatDock.aiWs', { ws })}</span>
          {showCtx && (
            <span
              className="tag trunc"
              style={{ height: 24, minWidth: 0 }}
              title={t('shell.chatDock.whatMainIsShowing')}
            >
              {CTX_ICON[view.kind]}
              <span className="trunc">{t('shell.chatDock.contextLabel', { label: view.label })}</span>
              <button
                aria-label={t('shell.chatDock.removeContext')}
                className="muted"
                onClick={() => setHiddenCtx(ctxKey)}
              >
                <IconCross size={9} />
              </button>
            </span>
          )}
          <span className="grow" />
          <button
            className="ibtn ibtn-s hide-narrow"
            aria-label={mode === 'full' ? t('shell.chatDock.exitFullScreenChat') : t('shell.chatDock.fullScreenChatJ')}
            aria-pressed={mode === 'full'}
            onClick={onFull}
          >
            <IconExpand />
          </button>
          <button
            className="ibtn ibtn-s hide-narrow"
            aria-label={t('shell.chatDock.popOutChat')}
            disabled={!sessionId}
            onClick={() => sessionId && window.open(sessionUrl(ws, sessionId), `kovar-chat-${ws}`)}
          >
            <IconPopout />
          </button>
          <button className="ibtn ibtn-s" aria-label={t('shell.chatDock.collapseChatJ')} onClick={onCollapse}>
            <IconCollapseDock />
          </button>
        </div>
        {opened && sessionId !== undefined ? (
          <Suspense fallback={<Loading />}>
            <ChatPanel key={sessionId ?? 'new'} ws={ws} sessionId={sessionId} onSession={onSession} />
          </Suspense>
        ) : (
          <Loading />
        )}
        <div className="row between mono-s muted hide-narrow" style={{ padding: '0 var(--sp-4) var(--sp-3)' }}>
          <span />
          <span>{mode === 'full' ? t('shell.chatDock.escToReturn') : t('shell.chatDock.dragDividerDoubleClick')}</span>
        </div>
      </section>

      {mode === 'rail' && (
        <aside className="chatrail" aria-label={t('shell.chatDock.aiChatCollapsed')}>
          <button
            className="ibtn"
            style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
            aria-label={t('shell.chatDock.openAiChatJ')}
            onClick={onOpen}
          >
            <IconSpark size={16} />
          </button>
          <span className="kbd">⌘J</span>
          <span className="vlab">{t('shell.chatDock.aiWs', { ws })}</span>
        </aside>
      )}
    </>
  )
}
