import { useRef, useState } from 'react'

import { useEventListener } from '../hooks/useEventListener'
import { useInterval } from '../hooks/useInterval'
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
import { lastChatSession, rememberChatSession, sessionFromPath } from './chatSession'

const CTX_ICON = {
  jobs: <IconRuns size={12} />,
  opencode: <IconAgents size={12} />,
  memory: <IconMemory size={12} />,
  settings: <IconSettings size={12} />,
  studio: <IconPieces size={12} />,
}

/**
 * The AI dock: opencode's web UI in an iframe that is always mounted (one per visited workspace,
 * so sessions survive navigation). Rail = 52px strip; split = resizable column; full = replaces Main.
 */
export function ChatDock({
  ws,
  mode,
  width,
  frames,
  view,
  onOpen,
  onFull,
  onCollapse,
}: {
  ws: string
  mode: DockMode
  width: string
  frames: Record<string, string>
  view: ViewContext | null
  onOpen: () => void
  onFull: () => void
  onCollapse: () => void
}) {
  const [loaded, setLoaded] = useState<Record<string, boolean>>({})
  const [hiddenCtx, setHiddenCtx] = useState<string | null>(null)
  const ctxKey = view ? `${view.kind}:${view.label}` : null
  const showCtx = view && hiddenCtx !== ctxKey
  const src = frames[ws]
  const frameBox = useRef<HTMLDivElement>(null)

  // Settings changed one of the chat's preferences: reload it so opencode reads them again.
  useEventListener('kovar:chat-reload', () => {
    for (const f of frameBox.current?.querySelectorAll('iframe') ?? []) f.contentWindow?.location.reload()
  })

  // Remember which conversation each workspace's chat is showing, so a reload reopens it. Paused
  // while the dock is hidden: the conversation can't change then.
  useInterval(
    () => {
      for (const f of frameBox.current?.querySelectorAll<HTMLIFrameElement>('iframe[data-ws]') ?? []) {
        try {
          const id = sessionFromPath(f.contentWindow?.location.pathname ?? '')
          const name = f.dataset.ws
          if (id && name && id !== lastChatSession(name)) rememberChatSession(name, id)
        } catch {
          // not loaded yet
        }
      }
    },
    mode === 'rail' ? null : 1500,
  )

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
            disabled={!src}
            onClick={() => src && window.open(src, `kovar-chat-${ws}`)}
          >
            <IconPopout />
          </button>
          <button className="ibtn ibtn-s" aria-label={t('shell.chatDock.collapseChatJ')} onClick={onCollapse}>
            <IconCollapseDock />
          </button>
        </div>
        <div className="frame" ref={frameBox}>
          {Object.entries(frames).map(([name, url]) => (
            <iframe
              // oxlint-disable-next-line react/iframe-missing-sandbox -- opencode's web UI is same-origin and trusted; needs scripts + same-origin for localStorage
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              key={name}
              data-ws={name}
              title={t('shell.chatDock.aiChatName', { name })}
              src={url}
              allow="clipboard-read; clipboard-write; microphone"
              style={{ display: name === ws ? undefined : 'none' }}
              onLoad={() => setLoaded((l) => ({ ...l, [name]: true }))}
            />
          ))}
        </div>
        <div className="row between mono-s muted hide-narrow" style={{ padding: '0 var(--sp-4) var(--sp-3)' }}>
          <span className="row g6">
            <i
              className={loaded[ws] ? undefined : 'pulse'}
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: loaded[ws] ? 'var(--sage-2)' : 'var(--line)',
                display: 'inline-block',
              }}
            />
            {loaded[ws] ? t('shell.chatDock.connected') : t('shell.chatDock.connecting')}
          </span>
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
          <span
            style={{
              marginTop: 'auto',
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: loaded[ws] ? 'var(--sage-2)' : 'var(--line)',
            }}
            className="pulse"
            title={loaded[ws] ? t('shell.chatDock.aiServerConnected') : t('shell.chatDock.aiServerConnecting')}
          />
        </aside>
      )}
    </>
  )
}
