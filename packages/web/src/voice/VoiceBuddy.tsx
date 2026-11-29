import { useRef } from 'react'

import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import { useCursorFollow } from '../hooks/useCursorFollow'
import { useLedGlobe } from '../hooks/useLedGlobe'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useNarrow } from '../hooks/useNarrow'
import { t } from '../i18n/t'
import { IconCross } from '../icons'
import type { VoiceView } from '../types/voice'
import { BUDDY, toolLabel } from './helpers'

const STATUS_LABEL: Record<VoiceView['status'], string> = {
  off: '',
  opening: t('voice.voiceBuddy.status.opening'),
  connecting: t('voice.voiceBuddy.status.connecting'),
  listening: t('voice.voiceBuddy.status.listening'),
  thinking: t('voice.voiceBuddy.status.thinking'),
  speaking: t('voice.voiceBuddy.status.speaking'),
  closed: t('voice.voiceBuddy.status.closed'),
}

/**
 * The call as a little character (EricTechPro/jarvis's sidekick): kovar's LED globe, rippling as it
 * talks, rides beside the mouse with its speech bubble on the far side — what each side said, what it's
 * doing, hang up. Reach for the bubble and it holds still. On a touch screen, with reduced motion or on
 * a phone, it stays docked in the corner instead. When the call ends it goes away; only a call that ended
 * on a problem stays, docked and still, to say what went wrong until it's closed.
 */
export function VoiceBuddy({
  view,
  onHangUp,
  onDismiss,
}: {
  view: VoiceView
  onHangUp: () => void
  onDismiss: () => void
}) {
  const body = useRef<HTMLElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const narrow = useNarrow()
  const canFollow = useMediaQuery('(pointer: fine) and (prefers-reduced-motion: no-preference)')
  const ended = view.status === 'closed'
  // Up while the call is, or after it to show what went wrong; it follows the mouse only while live.
  const open = view.status !== 'off' && !(ended && !view.error)
  const follows = canFollow && !narrow && !ended
  const place = useCursorFollow(body, bubble, BUDDY, open && follows)
  useLedGlobe(canvas, view.status, open)
  if (!open) return null

  const layout = follows ? `follows${place.side < 0 ? ' to-left' : ''}${place.high ? ' up' : ''}` : 'docked'
  return (
    <section ref={body} className={`voice-buddy ${layout}`} aria-label={t('voice.voiceBuddy.voiceCallWithKovar')}>
      <canvas ref={canvas} className={`voice-buddy-body is-${view.status}`} aria-hidden="true" />
      <div ref={bubble} className="voice-bubble" aria-live="polite">
        <div className="row g8">
          <span className="mono-s muted grow">{STATUS_LABEL[view.status]}</span>
          {ended && (
            <IconButton small label={t('voice.voiceBuddy.close')} onClick={onDismiss}>
              <IconCross />
            </IconButton>
          )}
        </div>
        {view.heard && (
          <p className="voice-heard small muted" dir="auto">
            {view.heard}
          </p>
        )}
        {view.said && (
          <p className="voice-said" dir="auto">
            {view.said}
          </p>
        )}
        {view.tools.length > 0 && (
          <div className="row g6 wrap">
            {view.tools.map((tool) => (
              <span key={tool.id} className="voice-tool mono-s">
                {toolLabel(tool.name)}…
              </span>
            ))}
          </div>
        )}
        {view.error && <p className="small voice-error">{view.error}</p>}
        {!ended && (
          <Button size="sm" variant="destroy" className="self-start" aria-keyshortcuts="Escape" onClick={onHangUp}>
            {t('voice.voiceBuddy.hangUpEsc')}
          </Button>
        )}
      </div>
    </section>
  )
}
