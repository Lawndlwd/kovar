import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { pieceBanner } from '../helpers/pieceStatus'
import { canDo } from '../helpers/studio'
import { useNow } from '../hooks/useNow'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import type { PieceEvent, PieceSummary, StudioData } from '../types/studio'
import { SendBackModal } from './SendBackModal'

/**
 * The piece's status, under its title: what it waits for and the buttons that move it on (approve,
 * send back, I posted it, type numbers, put it back). Green when it's your move, red when sent back.
 */
export function PieceBanner({
  ws,
  studio,
  piece,
  events,
  onPosted,
  onNumbers,
}: {
  ws: string
  studio: StudioData
  piece: PieceSummary
  events: PieceEvent[]
  onPosted: () => void
  onNumbers: () => void
}) {
  const write = useStudioWrite(ws)
  const now = useNow(60_000)
  const [sending, setSending] = useState(false)
  const role = studio.me.role
  const stage = studio.stages.find((s) => s.id === piece.stageId)
  const b = pieceBanner({
    piece,
    stage,
    stages: studio.stages,
    events,
    members: studio.members,
    me: studio.me.userId,
    canReview: canDo(role, 'review'),
    canPost: canDo(role, 'post'),
    canMake: canDo(role, 'make'),
    now,
  })
  const act = (a: 'approve' | 'posted' | 'numbers' | 'restore') => {
    if (a === 'approve') void write.run(() => api.approvePiece(ws, piece.id))
    else if (a === 'restore') void write.run(() => api.restorePiece(ws, piece.id))
    else if (a === 'posted') onPosted()
    else onNumbers()
  }
  return (
    <div role="status" className={`piece-banner ${b.tone}`}>
      <span className="piece-banner-t">
        <span className="piece-banner-l">{b.label}</span>
        <span className="piece-banner-x" dir="auto">
          {b.text}
        </span>
      </span>
      {b.primary && (
        <Button variant="primary" busy={write.busy} onClick={() => act(b.primary?.action ?? 'approve')}>
          {b.primary.label}
        </Button>
      )}
      {b.back && <Button onClick={() => setSending(true)}>{t('studio.pieceBanner.sendBack')}</Button>}
      {b.extra && (
        <Button className="piece-banner-extra" onClick={() => act(b.extra?.action ?? 'numbers')}>
          {b.extra.label}
        </Button>
      )}
      {sending && stage && (
        <SendBackModal
          piece={piece}
          here={stage}
          stages={studio.stages}
          myVideoComments={events.filter(
            (e) => e.kind === 'comment' && e.userId === studio.me.userId && e.videoAt !== null,
          )}
          busy={write.busy}
          onClose={() => setSending(false)}
          onSend={(note, to) =>
            void write
              .run(() => api.sendBackPiece(ws, piece.id, note, to))
              .then((ok) => {
                if (ok) setSending(false)
                return ok
              })
          }
        />
      )}
    </div>
  )
}
