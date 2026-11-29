import { Link } from 'react-router'

import { postedToday } from '../helpers/dashboard'
import { ymd } from '../helpers/dates'
import { todayBadge } from '../helpers/inboxView'
import { nextNumberLabel, stageNameOf } from '../helpers/studio'
import { currentSprint, sprintClock } from '../helpers/studioPlan'
import { wsUrl } from '../helpers/urls'
import { useSprints } from '../hooks/useSprints'
import { t, language } from '../i18n/t'
import type { InboxItem, PieceSummary, StudioData } from '../types/studio'

/**
 * The Inbox on a phone, as the design's Today screen: the studio and the sprint day, each channel's
 * posts today against its target with its next running number, then what needs you as big cards
 * that open the piece.
 */
export function PhoneToday({
  ws,
  studio,
  items,
  pieces,
  now,
}: {
  ws: string
  studio: StudioData
  items: InboxItem[]
  pieces: PieceSummary[]
  now: Date
}) {
  const sprint = currentSprint(useSprints(ws).data ?? [], ymd(now))
  const clock = sprint ? sprintClock(sprint, ymd(now)) : null
  const today = postedToday(pieces, studio.channels, now)
  return (
    <div className="today">
      <header className="today-head">
        <span className="today-mark" aria-hidden="true">
          {studio.studio.name.slice(0, 1).toLocaleUpperCase(language)}
        </span>
        <span className="today-name" dir="auto">
          {studio.studio.name}
        </span>
        {clock?.phase === 'now' && (
          <span className="today-day">
            {t('studio.phoneToday.dayDayTotal', { day: clock.day, total: clock.total })}
          </span>
        )}
      </header>
      <h1 className="today-h1">{t('common.today')}</h1>
      {today.per.length > 0 && (
        <div className="today-chans">
          {today.per.map(({ channel: c, done, target }) => {
            const next = nextNumberLabel(c)
            return (
              <section key={c.id} className="today-chan" aria-label={c.name}>
                <span className="today-chan-n" dir="auto">
                  {c.name}
                </span>
                <span className="today-chan-v">{target ? `${done} / ${target}` : done}</span>
                <span className="today-bar" aria-hidden="true">
                  <span style={{ width: `${target ? Math.min(100, (done / target) * 100) : 0}%` }} />
                </span>
                {next && (
                  <span className="today-chan-next" dir={c.dir}>
                    <bdi>{t('studio.phoneToday.nextNext', { next })}</bdi>
                  </span>
                )}
              </section>
            )
          })}
        </div>
      )}
      <span className="dash-k">{t('studio.phoneToday.needsYouItemscount', { count: items.length })}</span>
      {items.length === 0 ? (
        <p className="today-zero">{t('studio.phoneToday.nothingWaitsForYou')}</p>
      ) : (
        <div className="today-list">
          {items.map((i) => {
            const piece = pieces.find((p) => p.id === i.pieceId)
            const badge = todayBadge(i, piece?.postAt ?? null)
            const to = i.pieceId
              ? wsUrl(ws, `studio/pieces/${encodeURIComponent(i.pieceId)}`)
              : `?item=${encodeURIComponent(i.id)}`
            return (
              <Link key={i.id} to={to} className="today-card">
                <span className={`today-badge${badge.dark ? ' dark' : ''}`}>{badge.label}</span>
                <span className="today-card-t">
                  <span className="today-card-n" dir="auto">
                    {i.title || i.text}
                  </span>
                  <span className="today-card-s">
                    {[i.key, stageNameOf(studio, piece?.stageId).toLocaleUpperCase(language)]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <span className="today-chev" aria-hidden="true">
                  ›
                </span>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
