import { useRef, useState } from 'react'

import { Button } from '../components/Button'
import { MenuItem } from '../components/MenuItem'
import { Popover } from '../components/Popover'
import { Segmented } from '../components/Segmented'
import { Select } from '../components/Select'
import { TextButton } from '../components/TextButton'
import { TextInput } from '../components/TextInput'
import { Toggle } from '../components/Toggle'
import { type PieceFilter, type PieceView, filterCount, formatPlural, matches, viewOf } from '../helpers/pieceViews'
import { useNarrow } from '../hooks/useNarrow'
import { t } from '../i18n/t'
import type { PieceSummary, StudioData } from '../types/studio'
import { PiecesViewSwitch } from './PiecesViewSwitch'

const ANY = '*'

/**
 * Above the pieces: a tab per view (kovar's own and the ones you saved) with how many it holds,
 * "+ View" to save the current filter under a name, the filter itself, how the board groups, and
 * Board / Table / Calendar.
 */
export function PieceViewTabs({
  ws,
  studio,
  pieces,
  views,
  filter,
  onFilter,
  onSaveView,
  onRemoveView,
  byChannel,
  onGroup,
  view,
  onView,
  withDropped,
  onDropped,
}: {
  ws: string
  studio: StudioData
  pieces: PieceSummary[]
  views: PieceView[]
  filter: PieceFilter
  onFilter: (f: PieceFilter) => void
  onSaveView: (name: string) => void
  onRemoveView: (id: string) => void
  byChannel: boolean
  onGroup: (byChannel: boolean) => void
  view: 'board' | 'table'
  onView: (v: 'board' | 'table') => void
  withDropped: boolean
  onDropped: (on: boolean) => void
}) {
  const current = viewOf(views, filter)
  const live = pieces.filter((p) => !p.dropped)
  const [naming, setNaming] = useState<string | null>(null)
  const [filterOpen, setFilterOpen] = useState(false)
  const [groupOpen, setGroupOpen] = useState(false)
  const filterBtn = useRef<HTMLButtonElement>(null)
  const groupBtn = useRef<HTMLButtonElement>(null)
  const formats = [...new Set(pieces.map((p) => p.format))].toSorted()
  const set = (patch: Partial<Record<keyof PieceFilter, string | boolean | undefined>>) => {
    const next: Record<string, unknown> = { ...filter, ...patch }
    const out: PieceFilter = {}
    if (typeof next.channel === 'string') out.channel = next.channel
    if (typeof next.format === 'string') out.format = next.format
    if (typeof next.stage === 'string') out.stage = next.stage
    if (next.review === true) out.review = true
    onFilter(out)
  }
  const count = filterCount(filter)
  // A phone has no room for a row of tabs and buttons: a view picker, Filter, and Display for the rest.
  const narrow = useNarrow()
  const [displayOpen, setDisplayOpen] = useState(false)
  const displayBtn = useRef<HTMLButtonElement>(null)
  const groups = [
    { on: true, label: t('studio.pieceViewTabs.stageAndChannel') },
    { on: false, label: t('studio.pieceViewTabs.stageOnly') },
  ]
  const viewControls = (
    <>
      {current?.custom && (
        <TextButton
          aria-label={t('studio.pieceViewTabs.removeTheViewName', { name: current.name })}
          onClick={() => onRemoveView(current.id)}
        >
          {t('studio.pieceViewTabs.removeView')}
        </TextButton>
      )}
      {naming === null ? (
        <TextButton
          className="pv-add"
          disabled={count === 0 || current !== undefined}
          title={
            count === 0 ? t('studio.pieceViewTabs.filterThePiecesFirst') : t('studio.pieceViewTabs.saveThisFilterAs')
          }
          onClick={() => setNaming('')}
        >
          {t('studio.pieceViewTabs.view')}
        </TextButton>
      ) : (
        <TextInput
          compact
          autoFocus
          style={{ width: 180 }}
          value={naming}
          placeholder={t('studio.pieceViewTabs.nameThisView')}
          aria-label={t('studio.pieceViewTabs.nameOfTheNew')}
          onChange={(e) => setNaming(e.target.value)}
          onBlur={() => setNaming(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setNaming(null)
            if (e.key === 'Enter' && naming.trim()) {
              onSaveView(naming.trim())
              setNaming(null)
            }
          }}
        />
      )}
    </>
  )

  return (
    <div className="pv-row">
      {narrow ? (
        <Select
          className="pv-views"
          ariaLabel={t('studio.pieceViewTabs.savedViews')}
          value={current?.id}
          placeholder={t('studio.pieceViewTabs.filtered')}
          onChange={(id) => {
            const v = views.find((x) => x.id === id)
            if (v) onFilter(v.filter)
          }}
          options={views.map((v) => ({
            value: v.id,
            label: `${v.name} · ${live.filter((p) => matches(p, v.filter)).length}`,
          }))}
        />
      ) : (
        <div className="pv-tabs">
          <Segmented
            variant="tabs"
            label={t('studio.pieceViewTabs.savedViews')}
            value={current?.id ?? ''}
            onChange={(id) => {
              const v = views.find((x) => x.id === id)
              if (v) onFilter(v.filter)
            }}
            options={views.map((v) => ({
              value: v.id,
              label: (
                <>
                  {v.name}
                  <span className="pv-n">{live.filter((p) => matches(p, v.filter)).length}</span>
                </>
              ),
            }))}
          />
          {viewControls}
        </div>
      )}
      <span className="grow" />
      <Button
        ref={filterBtn}
        size="sm"
        className="pv-btn"
        aria-expanded={filterOpen}
        onClick={() => setFilterOpen((o) => !o)}
      >
        {t('studio.pieceViewTabs.filter')}
        {count ? ` · ${count}` : ''}
      </Button>
      <Popover
        anchor={filterBtn}
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        align="end"
        className="menu pv-pop"
      >
        <div className="col g10">
          {studio.channels.length > 1 && (
            <Select
              compact
              ariaLabel={t('common.channel')}
              value={filter.channel ?? ANY}
              onChange={(v) => set({ channel: v === ANY ? undefined : v })}
              options={[
                { value: ANY, label: t('studio.pieceViewTabs.everyChannel') },
                ...studio.channels.map((c) => ({ value: c.id, label: c.name, text: c.name })),
              ]}
            />
          )}
          {formats.length > 1 && (
            <Select
              compact
              ariaLabel={t('common.format')}
              value={filter.format ?? ANY}
              onChange={(v) => set({ format: v === ANY ? undefined : v })}
              options={[
                { value: ANY, label: t('studio.pieceViewTabs.everyFormat') },
                ...formats.map((f) => ({ value: f, label: formatPlural(f) })),
              ]}
            />
          )}
          <Select
            compact
            ariaLabel={t('studio.pieceViewTabs.stage')}
            value={filter.stage ?? ANY}
            onChange={(v) => set({ stage: v === ANY ? undefined : v })}
            options={[
              { value: ANY, label: t('studio.pieceViewTabs.everyStage') },
              ...studio.stages.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
          <span className="row g8 small">
            <Toggle
              label={t('studio.pieceViewTabs.onlyWhatWaitsFor')}
              checked={!!filter.review}
              onChange={(on) => set({ review: on })}
            />
            {t('studio.pieceViewTabs.onlyWhatWaitsFor')}
          </span>
          <span className="row g8 small">
            <Toggle label={t('studio.pieceViewTabs.showDroppedPieces')} checked={withDropped} onChange={onDropped} />
            {t('studio.pieceViewTabs.showDroppedPieces')}
          </span>
          {count > 0 && (
            <TextButton className="self-start" onClick={() => onFilter({})}>
              {t('studio.pieceViewTabs.clearTheFilter')}
            </TextButton>
          )}
        </div>
      </Popover>
      {narrow ? (
        <>
          <Button
            ref={displayBtn}
            size="sm"
            className="pv-btn"
            aria-expanded={displayOpen}
            onClick={() => setDisplayOpen((o) => !o)}
          >
            {t('studio.pieceViewTabs.display')}
          </Button>
          <Popover
            anchor={displayBtn}
            open={displayOpen}
            onClose={() => setDisplayOpen(false)}
            align="end"
            className="menu pv-pop"
          >
            <div className="col g12">
              <PiecesViewSwitch ws={ws} view={view} onView={onView} />
              {view === 'board' && (
                <div className="col">
                  {groups.map((g) => (
                    <MenuItem key={g.label} on={byChannel === g.on} onClick={() => onGroup(g.on)}>
                      {g.label}
                    </MenuItem>
                  ))}
                </div>
              )}
              <div className="row g8 wrap">{viewControls}</div>
            </div>
          </Popover>
        </>
      ) : (
        <>
          {view === 'board' && (
            <>
              <Button
                ref={groupBtn}
                size="sm"
                className="pv-btn"
                aria-expanded={groupOpen}
                onClick={() => setGroupOpen((o) => !o)}
              >
                {t('studio.pieceViewTabs.group')}
                {byChannel ? t('studio.pieceViewTabs.stageChannel') : t('common.stage')}
              </Button>
              <Popover anchor={groupBtn} open={groupOpen} onClose={() => setGroupOpen(false)} align="end" role="menu">
                {[
                  { on: true, label: t('studio.pieceViewTabs.stageAndChannel') },
                  { on: false, label: t('studio.pieceViewTabs.stageOnly') },
                ].map((g) => (
                  <MenuItem
                    key={g.label}
                    on={byChannel === g.on}
                    onClick={() => {
                      onGroup(g.on)
                      setGroupOpen(false)
                    }}
                  >
                    {g.label}
                  </MenuItem>
                ))}
              </Popover>
            </>
          )}
          <PiecesViewSwitch ws={ws} view={view} onView={onView} />
        </>
      )}
    </div>
  )
}
