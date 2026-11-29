import { Link, useSearchParams } from 'react-router'

import { Loading } from '../components/Loading'
import { Page } from '../components/Page'
import { PageBar } from '../components/PageBar'
import { PageBody } from '../components/PageBody'
import { Segmented } from '../components/Segmented'
import { Select } from '../components/Select'
import {
  averageViews,
  bySeries,
  followsSince,
  postedToday,
  rangeDays,
  toApprove,
  topPieces,
  viewsByDay,
} from '../helpers/dashboard'
import { ymd } from '../helpers/dates'
import { FEATURES } from '../helpers/features'
import { formatNumber } from '../helpers/format'
import { whenLabel } from '../helpers/pieceCard'
import { currentSprint, lastCount, sprintClock } from '../helpers/studioPlan'
import { checkpointList } from '../helpers/studioStats'
import { wsUrl } from '../helpers/urls'
import { useNow } from '../hooks/useNow'
import { usePieces } from '../hooks/usePieces'
import { useSprints } from '../hooks/useSprints'
import { useStudioStats } from '../hooks/useStudioStats'
import { t, language } from '../i18n/t'
import type { StudioData } from '../types/studio'
import { TalkHero } from '../voice/TalkHero'
import { ChannelPace } from './ChannelPace'
import { ViewsChart } from './ViewsChart'

const RANGES = ['7', '14', '30', '90'] as const
type Range = (typeof RANGES)[number]

/**
 * How the studio is doing, as the design lays it out. Growth: posted today against the goals, what
 * waits for approval, views and follows, views by day per channel, the best pieces and the best
 * series. Pipeline: how many pieces sit in each stage, each channel's pace and the sprint. The voice
 * (talk to kovar) sits on top.
 */
export function DashboardView({ ws, studio }: { ws: string; studio: StudioData }) {
  const [q, setQ] = useSearchParams()
  const now = useNow(60_000)
  const { data: pieces, isLoading } = usePieces(ws)
  const stats = useStudioStats(ws).data ?? []
  const sprint = currentSprint(useSprints(ws).data ?? [], ymd(now))
  const range: Range = RANGES.find((r) => r === q.get('range')) ?? '14'
  const tab = q.get('tab') === 'pipeline' ? 'pipeline' : 'growth'
  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(q)
    if (v === null) next.delete(k)
    else next.set(k, v)
    setQ(next, { replace: true })
  }
  if (isLoading) return <Loading />
  const all = (pieces ?? []).filter((p) => !p.dropped)
  const days = rangeDays(now, Number(range))
  const since = new Date(`${days[0]}T00:00:00`).getTime()
  const posted = postedToday(all, studio.channels, now)
  const approve = toApprove(all, studio.stages)
  const avg = averageViews(all)
  const follows = followsSince(all, since)
  const goal =
    sprint?.target && sprintClock(sprint, ymd(now)).phase === 'now'
      ? t('studio.dashboardView.goalBy', {
          goal: sprint.targetLabel ? sprint.targetLabel.toLocaleUpperCase(language) : formatNumber(sprint.target),
          when: whenLabel(sprint.ends, now),
        })
      : t('studio.dashboardView.lastDays', { range })
  const top = topPieces(all)
  const series = bySeries(all, studio.series)
  const best = series[0]?.avg ?? 1

  return (
    <Page
      bar={
        <PageBar
          path={[studio.studio.name.toLocaleUpperCase(language), t('studio.dashboardView.dashboard')]}
          title={t('studio.dashboardView.dashboard2')}
          aside={
            <Segmented
              variant="tabs"
              label={t('studio.dashboardView.dashboards')}
              value={tab}
              onChange={(item) => set('tab', item === 'growth' ? null : item)}
              options={[
                { value: 'growth', label: t('studio.dashboardView.growth') },
                { value: 'pipeline', label: t('common.pipeline') },
              ]}
            />
          }
        >
          <Select
            compact
            ariaLabel={t('studio.dashboardView.timeRange')}
            value={range}
            onChange={(r) => set('range', r === '14' ? null : r)}
            options={RANGES.map((r) => ({ value: r, label: t('studio.dashboardView.lastRDays', { r }) }))}
          />
        </PageBar>
      }
    >
      <PageBody className="dash">
        {FEATURES.voice && <TalkHero />}

        {tab === 'growth' ? (
          <>
            <div className="dash-stats">
              <section className="dash-card dash-stat">
                <span className="dash-k">{t('studio.dashboardView.postedToday')}</span>
                <span className="dash-v">{posted.target ? `${posted.done} / ${posted.target}` : posted.done}</span>
                <span className="dash-mono">{posted.sub || t('studio.dashboardView.noDailyGoalSet')}</span>
              </section>
              <Link to={wsUrl(ws, 'studio/inbox')} className="dash-card dash-stat">
                <span className="dash-k">{t('studio.dashboardView.toApprove')}</span>
                <span className="dash-v">{approve.count}</span>
                <span className="dash-mono">{approve.sub || t('studio.dashboardView.nothingWaits')}</span>
              </Link>
              <section className="dash-card dash-stat">
                <span className="dash-k">{t('studio.dashboardView.views24HAvg')}</span>
                <span className="dash-v">{avg === null ? '—' : formatNumber(avg)}</span>
                <span className="dash-mono">{t('studio.dashboardView.last10Pieces')}</span>
              </section>
              <section className="dash-card dash-stat">
                <span className="dash-k">{t('studio.dashboardView.followsRangeDays', { range })}</span>
                <span className="dash-v">{formatNumber(follows)}</span>
                <span className="dash-mono">{goal}</span>
              </section>
            </div>

            {studio.channels.length > 0 && (
              <div className="dash-grid2">
                {studio.channels.map((c) => (
                  <ViewsChart
                    key={c.id}
                    title={t('studio.dashboardView.nameViewsAt24', { name: c.name })}
                    days={days}
                    values={viewsByDay(all, c.id, days)}
                  />
                ))}
              </div>
            )}

            <div className="dash-grid2">
              <section className="dash-card dash-list">
                <span className="dash-card-t">{t('studio.dashboardView.topPiecesViewsAt')}</span>
                {top.length === 0 && <span className="small muted">{t('studio.dashboardView.noViewsYetThey')}</span>}
                {top.map((p) => {
                  const ch = studio.channels.find((c) => c.id === p.channelId)
                  return (
                    <Link key={p.id} to={wsUrl(ws, `studio/pieces/${encodeURIComponent(p.id)}`)} className="dash-top">
                      <span className="dash-mono strong" dir={ch?.dir}>
                        <bdi>{p.numberLabel ?? p.key}</bdi>
                      </span>
                      <span className="trunc" dir="auto">
                        {p.title}
                      </span>
                      <span className="dash-mono strong num">{formatNumber(p.views ?? 0)}</span>
                    </Link>
                  )
                })}
              </section>
              <section className="dash-card dash-list">
                <span className="dash-card-t">{t('studio.dashboardView.bySeriesPiecesLive')}</span>
                {series.length === 0 && (
                  <span className="small muted">{t('studio.dashboardView.noSeriesHasViews')}</span>
                )}
                {series.map((s) => (
                  <span key={s.id} className="dash-series">
                    <span dir="auto" className="trunc">
                      {s.name}
                    </span>
                    <span className="dash-track">
                      <span className="dash-fill" style={{ width: `${Math.round((s.avg / best) * 100)}%` }} />
                    </span>
                    <span className="dash-mono num">
                      {s.live} · {formatNumber(s.avg)}
                    </span>
                  </span>
                ))}
              </section>
            </div>
            <span className="dash-note">
              {t('studio.dashboardView.numbersAreReadBy', { checkpoints: checkpointList() })}
            </span>
          </>
        ) : (
          <>
            <div className="dash-stats">
              {studio.stages.map((s) => (
                <Link
                  key={s.id}
                  to={`${wsUrl(ws, 'studio/pieces')}?stage=${encodeURIComponent(s.id)}`}
                  className="dash-card dash-stat"
                >
                  <span className="dash-k">{s.name.toLocaleUpperCase(language)}</span>
                  <span className="dash-v">{all.filter((p) => p.stageId === s.id).length}</span>
                  <span className="dash-mono">
                    {s.review ? t('studio.dashboardView.reviewStep') : s.kind.toLocaleUpperCase(language)}
                  </span>
                </Link>
              ))}
            </div>
            {studio.channels.length > 0 && (
              <div className="studio-paces">
                {studio.channels.map((c) => (
                  <ChannelPace key={c.id} channel={c} stats={stats} today={now} />
                ))}
              </div>
            )}
            {sprint && (
              <Link
                to={wsUrl(ws, `studio/sprints?sprint=${encodeURIComponent(sprint.id)}`)}
                className="dash-card dash-stat"
              >
                <span className="dash-k">
                  {t('studio.dashboardView.sprint')}
                  {sprintClock(sprint, ymd(now)).phase === 'now'
                    ? t('studio.dashboardView.leftDaysLeft', { left: sprintClock(sprint, ymd(now)).left })
                    : t('studio.dashboardView.startsStarts', { starts: sprint.starts })}
                </span>
                <span className="dash-card-t" dir="auto">
                  {sprint.name}
                </span>
                {sprint.target && (
                  <span className="dash-mono">
                    {t('studio.dashboardView.localestringOfLocalestring2Uppercase', {
                      value: formatNumber(lastCount(sprint)?.value ?? 0),
                      target: formatNumber(sprint.target),
                      label: sprint.targetLabel.toLocaleUpperCase(language),
                    })}
                  </span>
                )}
              </Link>
            )}
          </>
        )}
      </PageBody>
    </Page>
  )
}
