import { dayLabel, ymd } from '../helpers/dates'
import { perDay } from '../helpers/studioPlan'
import { t } from '../i18n/t'
import type { Channel, PieceSummary } from '../types/studio'
import { CalendarPiece } from './CalendarPiece'

/** The week as a list of days, for phones: each day's pieces with their channel, and what's still free. */
export function CalendarAgenda({
  ws,
  days,
  today,
  byDay,
  channels,
}: {
  ws: string
  days: Date[]
  today: string
  byDay: Map<string, PieceSummary[]>
  channels: Channel[]
}) {
  const goal = channels.reduce((n, c) => n + perDay(c), 0)
  return (
    <ol className="col g10 studio-agenda">
      {days.map((d) => {
        const day = ymd(d)
        const list = byDay.get(day) ?? []
        const free = day >= today ? Math.max(0, goal - list.length) : 0
        return (
          <li
            key={day}
            className={`studio-box col g8${day === today ? ' today' : ''}${list.length === 0 ? ' empty' : ''}`}
          >
            <span className="row between g8">
              <b className="mono-s">{dayLabel(d)}</b>
              {goal > 0 && (
                <span className="mono-s muted">
                  {list.length}/{goal}
                  {free > 0 ? t('studio.calendarAgenda.freeFree', { free }) : ''}
                </span>
              )}
            </span>
            {list.length === 0 ? (
              <span className="small muted">{t('studio.calendarAgenda.nothingPlanned')}</span>
            ) : (
              list.map((p) => (
                <span key={p.id} className="col g2">
                  <span className="mono-s muted" dir="auto">
                    {channels.find((c) => c.id === p.channelId)?.name ?? t('common.noChannel')}
                  </span>
                  <CalendarPiece ws={ws} piece={p} draggable={false} />
                </span>
              ))
            )}
          </li>
        )
      })}
    </ol>
  )
}
