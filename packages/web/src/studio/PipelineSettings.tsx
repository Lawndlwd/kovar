import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import { Select } from '../components/Select'
import { TextButton } from '../components/TextButton'
import { TextInput } from '../components/TextInput'
import { Toggle } from '../components/Toggle'
import { STAGE_KIND_LABEL } from '../helpers/studio'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import { IconArrowDown, IconArrowUp, IconTrash } from '../icons'
import type { Stage, StageInput, StageKind } from '../types/studio'

/** A stage being edited: `key` stays the same while it is renamed or moved. */
type Row = StageInput & { key: string }

const rowsOf = (stages: Stage[]): Row[] =>
  stages.map((s) => ({
    key: s.id,
    id: s.id,
    name: s.name,
    kind: s.kind,
    review: s.review,
    backTo: s.backTo,
    numbers: s.numbers,
    doneBy: s.doneBy,
  }))

const KINDS: StageKind[] = ['idea', 'make', 'post', 'live']
const STAY = '-'

/**
 * The stages every piece goes through, in order. A review stage waits for a person: approve moves
 * the piece on, send back returns it with a note. Saved all at once.
 */
export function PipelineSettings({ ws, stages }: { ws: string; stages: Stage[] }) {
  const [rows, setRows] = useState(() => rowsOf(stages))
  const write = useStudioWrite(ws)
  const set = (key: string, patch: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const move = (i: number, by: number) => {
    const next = [...rows]
    const [r] = next.splice(i, 1)
    if (r) next.splice(i + by, 0, r)
    setRows(next)
  }
  const changed = JSON.stringify(rows) !== JSON.stringify(rowsOf(stages))
  const valid = rows.every((r) => r.name.trim()) && rows.some((r) => r.kind === 'idea') && rows.length >= 2

  return (
    <section className="col g12">
      <div className="set-table">
        <div className="set-row set-row-h">
          <span />
          <span>{t('common.stage')}</span>
          <span>{t('studio.pipelineSettings.for')}</span>
          <span>{t('studio.pipelineSettings.doneBy')}</span>
          <span>{t('common.review')}</span>
          <span>{t('studio.pipelineSettings.numbers')}</span>
          <span />
        </div>
        {rows.map((r, i) => (
          <div key={r.key} className="set-row">
            <span className="set-grip" aria-hidden="true">
              ⋮⋮
            </span>
            <TextInput
              compact
              aria-label={t('studio.pipelineSettings.stageName')}
              value={r.name}
              onChange={(e) => set(r.key, { name: e.target.value })}
              dir="auto"
            />
            <Select
              compact
              ariaLabel={t('studio.pipelineSettings.whatThisStageIs')}
              value={r.kind}
              onChange={(kind) => set(r.key, { kind })}
              options={KINDS.map((k) => ({ value: k, label: STAGE_KIND_LABEL[k] }))}
            />
            <TextInput
              compact
              aria-label={t('studio.pipelineSettings.whoDoesValue1', { stage: r.name || 'this stage' })}
              placeholder={t('studio.pipelineSettings.youClaudeCode')}
              value={r.doneBy ?? ''}
              onChange={(e) => set(r.key, { doneBy: e.target.value })}
            />
            <span className="col g6">
              <span className="row g6 small">
                <Toggle
                  label={t('studio.pipelineSettings.review')}
                  checked={!!r.review}
                  onChange={(review) => set(r.key, { review })}
                />
                {r.review ? t('studio.pipelineSettings.yes') : t('studio.pipelineSettings.no')}
              </span>
              {r.review && (
                <Select
                  compact
                  ariaLabel={t('studio.pipelineSettings.sendBackTo')}
                  value={r.backTo ?? STAY}
                  onChange={(v) => set(r.key, { backTo: v === STAY ? null : v })}
                  options={[
                    { value: STAY, label: t('studio.pipelineSettings.backStaysHere') },
                    ...rows
                      .slice(0, i)
                      .filter((x) => x.id)
                      .map((x) => ({
                        value: x.id ?? '',
                        label: t('studio.pipelineSettings.backToName', { name: x.name }),
                      })),
                  ]}
                />
              )}
            </span>
            <span className="row g6 small">
              <Toggle
                label={t('studio.pipelineSettings.numbers2')}
                checked={!!r.numbers}
                onChange={(numbers) => set(r.key, { numbers })}
              />
              {r.numbers ? t('studio.pipelineSettings.here') : '—'}
            </span>
            <span className="row g2">
              <IconButton
                small
                label={t('studio.pipelineSettings.moveNameUp', { name: r.name })}
                disabled={i === 0}
                onClick={() => move(i, -1)}
              >
                <IconArrowUp size={13} />
              </IconButton>
              <IconButton
                small
                label={t('studio.pipelineSettings.moveNameDown', { name: r.name })}
                disabled={i === rows.length - 1}
                onClick={() => move(i, 1)}
              >
                <IconArrowDown size={13} />
              </IconButton>
              <IconButton
                small
                label={t('studio.pipelineSettings.removeName', { name: r.name })}
                onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
              >
                <IconTrash size={12} />
              </IconButton>
            </span>
          </div>
        ))}
        <TextButton
          className="set-add"
          onClick={() => setRows([...rows, { key: crypto.randomUUID(), name: '', kind: 'make', review: false }])}
        >
          {t('studio.pipelineSettings.addStage')}
        </TextButton>
      </div>
      <span className="row g8">
        <span className="small muted">{t('studio.pipelineSettings.aNumberingStageGives')}</span>
        <span className="grow" />
        {changed && (
          <Button size="sm" onClick={() => setRows(rowsOf(stages))}>
            {t('studio.pipelineSettings.undoChanges')}
          </Button>
        )}
        <Button
          size="sm"
          variant="primary"
          busy={write.busy}
          disabled={!changed || !valid}
          onClick={() =>
            void write.run(() =>
              api.setStages(
                ws,
                rows.map(({ key: _key, ...s }) => s),
              ),
            )
          }
        >
          {t('studio.pipelineSettings.savePipeline')}
        </Button>
      </span>
      {!rows.some((r) => r.kind === 'idea') && (
        <p className="small danger-t">{t('studio.pipelineSettings.oneStageMustBe')}</p>
      )}
    </section>
  )
}
