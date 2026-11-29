import { piecePipeline } from '../helpers/pieceStatus'
import { canDo } from '../helpers/studio'
import { useNow } from '../hooks/useNow'
import { t } from '../i18n/t'
import type { PieceEvent, PieceSummary, StudioData } from '../types/studio'

/** PIPELINE: every stage the piece goes through, done, now or next, with when or what it waits for. */
export function PiecePipeline({
  studio,
  piece,
  events,
}: {
  studio: StudioData
  piece: PieceSummary
  events: PieceEvent[]
}) {
  const now = useNow(60_000)
  const steps = piecePipeline({
    piece,
    stage: studio.stages.find((s) => s.id === piece.stageId),
    stages: studio.stages,
    events,
    canReview: canDo(studio.me.role, 'review'),
    now,
  })
  return (
    <section className="piece-pipeline" aria-label={t('studio.piecePipeline.pipeline')}>
      <span className="piece-card-k">{t('common.pipeline')}</span>
      {steps.map((s) => (
        <span key={s.id} className="piece-step">
          <span className={`piece-step-dot ${s.state}`} aria-hidden="true" />
          <span className="grow">{s.name}</span>
          <span className="piece-step-note">{s.note}</span>
        </span>
      ))}
    </section>
  )
}
