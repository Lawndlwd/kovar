import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { Button } from '../components/Button'
import { Loading } from '../components/Loading'
import { Page } from '../components/Page'
import { PageBar } from '../components/PageBar'
import { PageBody } from '../components/PageBody'
import {
  builtInViews,
  filterFromParams,
  filterParams,
  matches,
  type PieceFilter,
  readSavedViews,
} from '../helpers/pieceViews'
import { canDo } from '../helpers/studio'
import { wsUrl } from '../helpers/urls'
import { usePieces } from '../hooks/usePieces'
import { usePref } from '../hooks/usePref'
import { t, language } from '../i18n/t'
import { IconPlus } from '../icons'
import type { StudioData } from '../types/studio'
import { NewPiecePanel } from './NewPiecePanel'
import { PiecesBoard } from './PiecesBoard'
import { PiecesEmpty } from './PiecesEmpty'
import { PiecesSelectionBar } from './PiecesSelectionBar'
import { PiecesTable } from './PiecesTable'
import { PieceViewTabs } from './PieceViewTabs'
import { SprintPill } from './SprintPill'
import { TableColumns } from './TableColumns'

/**
 * Every piece of the studio: a board (a lane per channel, a column per stage) or a table, narrowed
 * by a saved view or a filter; the running sprint beside the title; a side panel for a new piece.
 * What's shown lives in the address, so a view can be linked.
 */
export function PiecesView({ ws, studio }: { ws: string; studio: StudioData }) {
  const [q, setQ] = useSearchParams()
  const navigate = useNavigate()
  const { data: pieces, isLoading, error } = usePieces(ws)
  const [savedJson, setSavedJson] = usePref<string>(`kovar:views:${ws}`, '[]')
  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(q)
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    setQ(next)
  }
  const all = pieces ?? []
  const saved = readSavedViews(savedJson)
  const views = [...builtInViews(studio, all), ...saved]
  const filter = filterFromParams(q)
  const view = q.get('view') === 'table' ? 'table' : 'board'
  const byChannel = q.get('group') !== 'stage'
  const withDropped = q.get('dropped') === '1'
  const canMake = canDo(studio.me.role, 'make') && studio.series.length > 0
  const shown = all.filter((p) => matches(p, filter))
  const creating = q.get('new') === '1'
  const openNew = (stageId?: string, channelId?: string | null) =>
    set({ new: '1', at: stageId ?? null, in: channelId === undefined ? null : (channelId ?? '-') })
  const startChannel = q.get('in')
  const [hiddenCols, setHiddenCols] = usePref<string>(`kovar:table-cols:${ws}`, '')
  const hidden = hiddenCols ? hiddenCols.split(',') : []
  const [selected, setSelected] = useState<string[]>([])
  const table = view === 'table' && all.length > 0

  const saveView = (name: string) =>
    setSavedJson(
      JSON.stringify([
        ...saved.map(({ id, name: n, filter: f }) => ({ id, name: n, filter: f })),
        { id: `v${crypto.randomUUID().slice(0, 8)}`, name, filter },
      ]),
    )
  const removeView = (id: string) => {
    setSavedJson(
      JSON.stringify(
        saved.filter((v) => v.id !== id).map(({ id: i, name, filter: f }) => ({ id: i, name, filter: f })),
      ),
    )
    set(filterParams({}))
  }

  const tabs = (
    <PieceViewTabs
      ws={ws}
      studio={studio}
      pieces={all}
      views={views}
      filter={filter}
      onFilter={(f: PieceFilter) => set(filterParams(f))}
      onSaveView={saveView}
      onRemoveView={removeView}
      byChannel={byChannel}
      onGroup={(on) => set({ group: on ? null : t('studio.piecesView.stage') })}
      view={view}
      onView={(v) => set({ view: v === 'board' ? null : v })}
      withDropped={withDropped}
      onDropped={(on) => set({ dropped: on ? '1' : null })}
    />
  )
  // One header for every view (board, table): the same title, sprint, saved views and filters, and
  // NEW PIECE; the table adds its column picker. Search is the top bar's.
  const bar = (
    <PageBar
      path={[studio.studio.name.toLocaleUpperCase(language), t('common.piecesCaps')]}
      title={t('common.pieces')}
      sub={t('studio.piecesView.everyVideoImageCarousel')}
      aside={<SprintPill ws={ws} studio={studio} pieces={all} />}
      main={tabs}
    >
      {table && <TableColumns hidden={hidden} onHidden={(ids) => setHiddenCols(ids.join(','))} />}
      {canMake && (
        <Button variant="primary" onClick={() => openNew()}>
          <IconPlus size={13} />
          {t('studio.piecesView.newPiece')}
        </Button>
      )}
    </PageBar>
  )

  return (
    <Page
      bar={bar}
      over={
        table && selected.length > 0 ? (
          <PiecesSelectionBar ws={ws} studio={studio} ids={selected} onClear={() => setSelected([])} />
        ) : undefined
      }
      panel={
        creating && canMake ? (
          <NewPiecePanel
            key={`${q.get('at') ?? ''}:${startChannel ?? ''}`}
            ws={ws}
            studio={studio}
            {...(q.get('at') ? { stageId: q.get('at') ?? undefined } : {})}
            {...(startChannel !== null ? { channelId: startChannel === '-' ? null : startChannel } : {})}
            onClose={() => set({ new: null, at: null, in: null })}
            onCreated={(id) => void navigate(wsUrl(ws, `studio/pieces/${encodeURIComponent(id)}`))}
          />
        ) : undefined
      }
    >
      <PageBody className="l-col">
        {table && (
          <div className="ptable-page">
            <PiecesTable
              ws={ws}
              studio={studio}
              pieces={shown}
              withDropped={withDropped}
              hidden={hidden}
              selected={selected}
              onSelect={setSelected}
            />
          </div>
        )}
        {isLoading ? (
          <Loading />
        ) : error ? (
          <p className="small danger-t pieces-pad">{error.message}</p>
        ) : studio.series.length === 0 ? (
          <p className="small pieces-pad">{t('studio.piecesView.noSeriesYetA')}</p>
        ) : all.length === 0 ? (
          <PiecesEmpty ws={ws} studio={studio} onNew={canMake ? () => openNew() : null} />
        ) : table ? null : (
          <PiecesBoard
            ws={ws}
            studio={studio}
            pieces={shown}
            withDropped={withDropped}
            byChannel={byChannel}
            onAdd={canMake ? openNew : null}
          />
        )}
      </PageBody>
    </Page>
  )
}
