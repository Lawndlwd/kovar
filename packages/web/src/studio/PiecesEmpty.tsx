import { Button } from '../components/Button'
import { ButtonLink } from '../components/ButtonLink'
import { wsUrl } from '../helpers/urls'
import { t } from '../i18n/t'
import type { StudioData } from '../types/studio'

/** A studio with no pieces yet: what a piece is, its road through the pipeline, and where to start. */
export function PiecesEmpty({ ws, studio, onNew }: { ws: string; studio: StudioData; onNew: (() => void) | null }) {
  const road = studio.stages.map((s) => s.name).join(' → ')
  const series = studio.series[0]?.key
  return (
    <div className="pieces-empty-wrap">
      <div className="pieces-empty">
        <span className="pieces-empty-k">{t('studio.piecesEmpty.noPiecesYet')}</span>
        <h2 className="pieces-empty-h">{t('studio.piecesEmpty.yourStudioIsReady')}</h2>
        <span className="pieces-empty-t">{t('studio.piecesEmpty.aPieceIsOne', { road })}</span>
        <span className="row g8 wrap">
          {onNew && (
            <Button variant="primary" onClick={onNew}>
              {t('studio.piecesEmpty.newPiece')}
            </Button>
          )}
          <ButtonLink to={wsUrl(ws, 'studio/settings/pipeline')}>
            {t('studio.piecesEmpty.adjustThePipeline')}
          </ButtonLink>
          <span className="pieces-empty-ai">
            {t('studio.piecesEmpty.orAskTheAi')}
            {series ? t('studio.piecesEmpty.forSeries', { series }) : ''}”
          </span>
        </span>
      </div>
    </div>
  )
}
