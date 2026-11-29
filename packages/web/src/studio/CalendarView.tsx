import { type DragEvent, useState } from 'react'
import { useSearchParams } from 'react-router'

import { api } from '../api'
import { IconButton } from '../components/IconButton'
import { Loading } from '../components/Loading'
import { Page } from '../components/Page'
import { PageBar } from '../components/PageBar'
import { PageBody } from '../components/PageBody'
import { Segmented } from '../components/Segmented'
import { TextButton } from '../components/TextButton'
import { addDays, MONTHS, MONTHS_SHORT, startOfWeek, WEEKDAYS_MONDAY_FIRST, weekdayDay, ymd } from '../helpers/dates'
import { canDo } from '../helpers/studio'
import { dayGoal, perDay, pieceDay, piecesByDay } from '../helpers/studioPlan'
import { useNarrow } from '../hooks/useNarrow'
import { useNow } from '../hooks/useNow'
import { usePieces } from '../hooks/usePieces'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t, language } from '../i18n/t'
import { IconChevRight } from '../icons'
import type { PieceSummary, StudioData } from '../types/studio'
import { CalendarAgenda } from './CalendarAgenda'
import { CalendarPiece } from './CalendarPiece'
import { CalendarReady } from './CalendarReady'

const NO_CHANNEL = '-'
const PIECE = 'application/x-kovar-piece'

/** A date's day, keeping its time: "2026-11-27T18:00" moved to the 28th is "2026-11-28T18:00". */
const moveTo = (postAt: string | null, day: string) => (postAt?.includes('T') ? `${day}${postAt.slice(10)}` : day)

/**
 * When pieces go out: a week with one row per channel (its daily goal as free slots), or a month.
 * Drag a ready piece onto a day to give it a date. Dates are suggestions: posting stays yours.
 */
export function CalendarView({ ws, studio }: { ws: string; studio: StudioData }) {
  const { data: pieces, isLoading } = usePieces(ws)
  const [q, setQ] = useSearchParams()
  const now = useNow(60_000)
  const write = useStudioWrite(ws)
  const narrow = useNarrow()
  const [over, setOver] = useState<string | null>(null)
  const today = ymd(now)
  const view = q.get('view') === 'month' ? 'month' : 'week'
  const anchor = q.get('at') ? new Date(`${q.get('at')}T00:00`) : now
  const canMove = canDo(studio.me.role, 'make')
  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(q)
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    setQ(next)
  }
  if (isLoading) return <Loading />

  const all = (pieces ?? []).filter((p) => !p.dropped)
  const byDay = piecesByDay(all)
  const postStages = new Set(studio.stages.filter((s) => s.kind === 'post').map((s) => s.id))
  const ready = all.filter((p) => postStages.has(p.stageId) && !pieceDay(p))

  const drop = (day: string) => ({
    onDragOver: (e: DragEvent) => {
      if (!canMove || !e.dataTransfer.types.includes(PIECE)) return
      e.preventDefault()
      setOver(day)
    },
    onDragLeave: () => setOver(null),
    onDrop: (e: DragEvent) => {
      setOver(null)
      const p = all.find((x) => x.id === e.dataTransfer.getData(PIECE))
      if (!p) return
      e.preventDefault()
      void write.run(() => api.patchPiece(ws, p.id, { postAt: moveTo(p.postAt, day) }))
    },
  })

  const monday = startOfWeek(anchor)
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const gridStart = startOfWeek(first)
  const month = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const step = (n: number) =>
    set({
      at: ymd(view === 'week' ? addDays(monday, 7 * n) : new Date(anchor.getFullYear(), anchor.getMonth() + n, 1)),
    })
  const rows = [
    ...studio.channels.map((c) => ({
      id: c.id,
      name: c.name,
      goal: dayGoal(c),
      slots: perDay(c),
    })),
    ...(all.some((p) => !p.channelId && pieceDay(p))
      ? [{ id: NO_CHANNEL, name: t('common.noChannel'), goal: '', slots: 0 }]
      : []),
  ]
  const inRow = (list: PieceSummary[] | undefined, row: string) =>
    (list ?? []).filter((p) => (p.channelId ?? NO_CHANNEL) === row)

  const range =
    view === 'week'
      ? `${week[0]?.getDate() ?? ''} – ${week[6]?.getDate() ?? ''} ${(MONTHS_SHORT[(week[6] ?? monday).getMonth()] ?? '').toLocaleUpperCase(language)}`
      : `${(MONTHS[anchor.getMonth()] ?? '').toLocaleUpperCase(language)} ${anchor.getFullYear()}`

  return (
    <Page
      bar={
        <PageBar
          path={[studio.studio.name.toLocaleUpperCase(language), t('studio.calendarView.calendar')]}
          title={t('studio.calendarView.postingCalendar')}
          sub={narrow ? t('studio.calendarView.giveAPieceIts') : t('studio.calendarView.oneRowPerChannel')}
        >
          <IconButton
            small
            label={view === 'week' ? t('studio.calendarView.previousWeek') : t('studio.calendarView.previousMonth')}
            className="pagebar-step"
            onClick={() => step(-1)}
          >
            <IconChevRight style={{ transform: 'rotate(180deg)' }} />
          </IconButton>
          <TextButton
            className="cal-range"
            title={t('studio.calendarView.backToToday')}
            onClick={() => set({ at: null })}
          >
            {range}
          </TextButton>
          <IconButton
            small
            label={view === 'week' ? t('studio.calendarView.nextWeek') : t('studio.calendarView.nextMonth')}
            className="pagebar-step"
            onClick={() => step(1)}
          >
            <IconChevRight />
          </IconButton>
          <Segmented
            variant="joined"
            label={t('common.view')}
            value={view}
            onChange={(v) => set({ view: v === 'week' ? null : v })}
            options={[
              { value: 'month', label: t('studio.calendarView.month') },
              { value: 'week', label: t('studio.calendarView.week') },
            ]}
          />
        </PageBar>
      }
    >
      <PageBody className="cal-body">
        <section className="cal-main">
          <div className="studio-cal-wrap">
            {view === 'week' && narrow ? (
              <CalendarAgenda ws={ws} days={week} today={today} byDay={byDay} channels={studio.channels} />
            ) : view === 'week' ? (
              <div className="studio-week" style={{ gridTemplateColumns: `140px repeat(7, minmax(120px, 1fr))` }}>
                <span />
                {week.map((d) => (
                  <span key={ymd(d)} className={`studio-day-h${ymd(d) === today ? ' today' : ''}`}>
                    {weekdayDay(d)}
                  </span>
                ))}
                {rows.map((row) => (
                  <div key={row.id} style={{ display: 'contents' }}>
                    <span className="col g2 studio-row-h">
                      <b className="small" dir="auto">
                        {row.name}
                      </b>
                      {row.goal && <span className="cal-goal">{row.goal.toLocaleUpperCase(language)}</span>}
                    </span>
                    {week.map((d) => {
                      const day = ymd(d)
                      const list = inRow(byDay.get(day), row.id)
                      const free = day >= today ? Math.max(0, row.slots - list.length) : 0
                      return (
                        <div
                          key={day}
                          className={`studio-cell col g4${day === today ? ' today' : ''}${over === `${row.id}:${day}` ? ' is-drop' : ''}`}
                          {...drop(day)}
                          onDragOver={(e) => {
                            if (!canMove || !e.dataTransfer.types.includes(PIECE)) return
                            e.preventDefault()
                            setOver(`${row.id}:${day}`)
                          }}
                        >
                          {list.map((p) => (
                            <CalendarPiece key={p.id} ws={ws} piece={p} draggable={canMove} />
                          ))}
                          {Array.from({ length: free }, (_, i) => (
                            <span key={i} className="studio-slot free">
                              {t('studio.calendarView.freeSlot')}
                            </span>
                          ))}
                          {row.slots > 0 && day <= today && (
                            <span className="studio-cell-n">
                              {list.length}/{row.slots}
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            ) : (
              <div className="studio-month">
                {WEEKDAYS_MONDAY_FIRST.map((w) => (
                  <span key={w} className="mono-s muted studio-day-h">
                    {w}
                  </span>
                ))}
                {month.map((d) => {
                  const day = ymd(d)
                  const list = byDay.get(day) ?? []
                  return (
                    <div
                      key={day}
                      className={`studio-cell col g4${day === today ? ' today' : ''}${d.getMonth() === anchor.getMonth() ? '' : ' other'}${over === day ? ' is-drop' : ''}`}
                      {...drop(day)}
                    >
                      <span className="mono-s muted">{d.getDate()}</span>
                      {list.slice(0, 3).map((p) => (
                        <CalendarPiece key={p.id} ws={ws} piece={p} draggable={canMove} />
                      ))}
                      {list.length > 3 && (
                        <span className="mono-s muted">
                          +{list.length - 3}
                          {t('studio.calendarView.more')}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>
        <aside className="cal-ready" aria-label={t('studio.calendarView.readyNoTimeYet')}>
          <span className="cal-ready-k">{t('studio.calendarView.readyNoTimeYet2', { count: ready.length })}</span>
          {ready.length === 0 && <span className="small muted">{t('studio.calendarView.piecesReadyToPost')}</span>}
          {ready.map((p) => (
            <CalendarReady
              key={p.id}
              ws={ws}
              piece={p}
              channel={studio.channels.find((c) => c.id === p.channelId)}
              draggable={canMove}
            />
          ))}
          <span className="cal-note">{t('studio.calendarView.timesAreSuggestionsWritten')}</span>
        </aside>
      </PageBody>
    </Page>
  )
}
