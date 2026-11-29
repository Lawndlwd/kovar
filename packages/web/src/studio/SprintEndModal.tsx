import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { Checkbox } from '../components/Checkbox'
import { Modal } from '../components/Modal'
import { Select } from '../components/Select'
import { monthDay } from '../helpers/dates'
import { stageNameOf } from '../helpers/studio'
import { sprintEndMoves } from '../helpers/studioPlan'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t, language } from '../i18n/t'
import type { PieceSummary, Sprint, StudioData } from '../types/studio'

const NONE = '-'

/**
 * Ending a sprint, as the design's modal: its numbers (progress, pieces live, not finished), then
 * the unfinished pieces, ticked to move on to the next sprint; unticked ones leave without a sprint.
 * The sprint keeps its numbers for the dashboard.
 */
export function SprintEndModal({
  ws,
  studio,
  sprint,
  unfinished,
  live,
  progress,
  others,
  onClose,
}: {
  ws: string
  studio: StudioData
  sprint: Sprint
  unfinished: PieceSummary[]
  live: number
  /** The goal's last typed value ("8,940") and what it counts, or null without a target. */
  progress: { value: string; label: string } | null
  /** Sprints to move pieces to (not ended). */
  others: Sprint[]
  onClose: () => void
}) {
  const write = useStudioWrite(ws)
  const [picked, setPicked] = useState<string[]>(() => unfinished.map((p) => p.id))
  const [to, setTo] = useState(others[0]?.id ?? NONE)
  const next = others.find((o) => o.id === to)
  const move = picked.length

  const end = async () => {
    const moves = sprintEndMoves(
      unfinished.map((p) => p.id),
      picked,
      to === NONE ? null : to,
    )
    const ok = await write.run(async () => {
      for (const m of moves) await api.moveSprintPieces(ws, sprint.id, m.to, m.ids)
      return true
    })
    if (ok) onClose()
  }

  return (
    <Modal
      kicker={`${sprint.name.toLocaleUpperCase(language)} · ${monthDay(sprint.starts)} – ${monthDay(sprint.ends)}`}
      title={t('studio.sprintEndModal.endTheSprint')}
      width={560}
      onClose={onClose}
      actions={
        <>
          <Button className="dialog-cancel" onClick={onClose}>
            {t('studio.sprintEndModal.notYet')}
          </Button>
          <Button variant="primary" busy={write.busy} onClick={() => void end()}>
            {move > 0 ? t('studio.sprintEndModal.endMoveMove', { move }) : t('studio.sprintEndModal.endTheSprint2')}
          </Button>
        </>
      }
    >
      <div className="se-kpis">
        {progress && (
          <span>
            <b>{progress.value}</b>
            <span className="dash-k">{progress.label}</span>
          </span>
        )}
        <span>
          <b>{live}</b>
          <span className="dash-k">{t('studio.sprintEndModal.piecesLive')}</span>
        </span>
        <span>
          <b>{unfinished.length}</b>
          <span className="dash-k">{t('studio.sprintEndModal.notFinished')}</span>
        </span>
      </div>
      {unfinished.length > 0 && (
        <fieldset className="inv-set">
          <legend className="dash-k">
            {next
              ? t('studio.sprintEndModal.moveToUppercase', { sprint: next.name.toLocaleUpperCase(language) })
              : t('studio.sprintEndModal.leaveWithoutASprint')}
            {t('studio.sprintEndModal.untickToLeaveWithout')}
          </legend>
          {others.length > 1 && (
            <Select
              compact
              ariaLabel={t('studio.sprintEndModal.moveTo')}
              value={to}
              onChange={setTo}
              options={[
                ...others.map((o) => ({
                  value: o.id,
                  label: t('studio.sprintEndModal.toName', { name: o.name }),
                  text: o.name,
                })),
                { value: NONE, label: t('studio.sprintEndModal.toNoSprint') },
              ]}
            />
          )}
          <div className="se-list">
            {unfinished.map((p) => (
              <span key={p.id} className="se-row">
                <Checkbox
                  label={p.title}
                  checked={picked.includes(p.id)}
                  onChange={(on) => setPicked(on ? [...picked, p.id] : picked.filter((x) => x !== p.id))}
                />
                <span className="se-key">{p.key}</span>
                <span className="se-title" dir="auto">
                  {p.title}
                </span>
                <span className="se-stage">{stageNameOf(studio, p.stageId).toLocaleUpperCase(language)}</span>
              </span>
            ))}
          </div>
        </fieldset>
      )}
      <span className="modal-note">{t('studio.sprintEndModal.theSprintKeepsIts')}</span>
    </Modal>
  )
}
