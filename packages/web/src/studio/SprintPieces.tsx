import { useState } from 'react'
import { Link } from 'react-router'

import { api } from '../api'
import { Button } from '../components/Button'
import { Select } from '../components/Select'
import { wsUrl } from '../helpers/urls'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t, language } from '../i18n/t'
import type { PieceSummary, Sprint, StudioData } from '../types/studio'
import { SprintEndModal } from './SprintEndModal'

/**
 * The sprint's pieces by stage, a way to add one, and once it ended, End the sprint: a modal that
 * moves the unfinished ones on to another sprint (you pick which).
 */
export function SprintPieces({
  ws,
  studio,
  sprint,
  pieces,
  others,
  ended,
  progress,
  canEdit,
}: {
  ws: string
  studio: StudioData
  sprint: Sprint
  pieces: PieceSummary[]
  others: Sprint[]
  ended: boolean
  /** The goal's last typed value and what it counts, for the end-of-sprint numbers. */
  progress: { value: string; label: string } | null
  canEdit: boolean
}) {
  const write = useStudioWrite(ws)
  const inSprint = pieces.filter((p) => p.sprintId === sprint.id && !p.dropped)
  const liveStages = new Set(studio.stages.filter((s) => s.kind === 'live').map((s) => s.id))
  const unfinished = inSprint.filter((p) => !liveStages.has(p.stageId))
  const [ending, setEnding] = useState(false)
  const addable = pieces.filter((p) => !p.dropped && p.sprintId !== sprint.id)

  return (
    <section className="sprint-pieces" aria-label={t('studio.sprintPieces.piecesInThisSprint')}>
      <span className="dash-card-t">{t('studio.sprintPieces.piecesInThisSprint2', { count: inSprint.length })}</span>
      <div className="sprint-tiles">
        {studio.stages.map((s) => (
          <Link
            key={s.id}
            to={`${wsUrl(ws, 'studio/pieces')}?stage=${encodeURIComponent(s.id)}`}
            className="sprint-tile"
          >
            <span className="dash-mono">{s.name.toLocaleUpperCase(language)}</span>
            <span className="sprint-tile-n">{inSprint.filter((p) => p.stageId === s.id).length}</span>
          </Link>
        ))}
      </div>
      {canEdit && addable.length > 0 && (
        <Select
          compact
          searchable
          ariaLabel={t('studio.sprintPieces.addAPieceTo')}
          value={undefined}
          placeholder={t('studio.sprintPieces.addAPiece')}
          onChange={(id) => void write.run(() => api.patchPiece(ws, id, { sprintId: sprint.id }))}
          options={addable.map((p) => ({ value: p.id, label: `${p.key} · ${p.title}`, text: `${p.key} ${p.title}` }))}
        />
      )}
      {canEdit && ended && unfinished.length > 0 && (
        <div className="sprint-end">
          <span className="grow">{t('studio.sprintPieces.endedWith', { count: unfinished.length })}</span>
          <Button variant="primary" size="sm" onClick={() => setEnding(true)}>
            {t('studio.sprintPieces.endTheSprint')}
          </Button>
        </div>
      )}
      {ending && (
        <SprintEndModal
          ws={ws}
          studio={studio}
          sprint={sprint}
          unfinished={unfinished}
          live={inSprint.length - unfinished.length}
          progress={progress}
          others={others}
          onClose={() => setEnding(false)}
        />
      )}
      <span className="dash-note">{t('studio.sprintPieces.whenTheSprintEnds')}</span>
    </section>
  )
}
