import { Link, useSearchParams } from 'react-router'

import { Button } from '../components/Button'
import { Loading } from '../components/Loading'
import { Page } from '../components/Page'
import { PageBar } from '../components/PageBar'
import { PageBody } from '../components/PageBody'
import { PageColumn } from '../components/PageColumn'
import { monthDay, ymd } from '../helpers/dates'
import { formatNumber } from '../helpers/format'
import { canDo } from '../helpers/studio'
import {
  currentSprint,
  dayGoal,
  daysBetween,
  lastCount,
  postedBetween,
  postTarget,
  sprintClock,
} from '../helpers/studioPlan'
import { useNow } from '../hooks/useNow'
import { usePieces } from '../hooks/usePieces'
import { useSprints } from '../hooks/useSprints'
import { t, language } from '../i18n/t'
import type { StudioData } from '../types/studio'
import { SprintPanel } from './SprintPanel'
import { SprintPieces } from './SprintPieces'
import { SprintProgress } from './SprintProgress'

const PHASE = {
  now: t('studio.sprintsView.phase.now'),
  next: t('studio.sprintsView.phase.next'),
  past: t('studio.sprintsView.phase.past'),
}

/** "2026-12-26" → "Dec 26", for a sentence. */
const titleDay = (d: string) => monthDay(d).charAt(0) + monthDay(d).slice(1).toLowerCase()

/** The studio's sprints: a goal over a few weeks, how it's going, and the pieces made for it. */
export function SprintsView({ ws, studio }: { ws: string; studio: StudioData }) {
  const { data: sprints, isLoading } = useSprints(ws)
  const pieces = usePieces(ws).data ?? []
  const [q, setQ] = useSearchParams()
  const today = ymd(useNow(60_000))
  const canEdit = canDo(studio.me.role, 'make')
  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(q)
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    setQ(next)
  }
  if (isLoading) return <Loading />
  const list = sprints ?? []
  const sprint = list.find((s) => s.id === q.get('sprint')) ?? currentSprint(list, today)
  const panel = q.get('panel')
  const clock = sprint ? sprintClock(sprint, today) : null
  const last = sprint ? lastCount(sprint) : undefined
  const end = sprint && clock ? (clock.phase === 'now' ? today : sprint.ends) : ''
  const posted = sprint ? postedBetween(pieces, sprint.starts, end < sprint.starts ? sprint.starts : end) : 0
  const target = sprint ? postTarget(studio.channels, daysBetween(sprint.starts, sprint.ends)) : null

  const label = (sprint?.targetLabel || t('studio.sprintsView.count')).toLowerCase()
  const pace =
    sprint?.target && clock?.phase === 'now' && clock.left > 0
      ? Math.max(0, Math.ceil((sprint.target - (last?.value ?? 0)) / clock.left))
      : null
  const inSprint = pieces.filter(
    (p) => p.sprintId === sprint?.id || (sprint && postedBetween([p], sprint.starts, sprint.ends) > 0),
  )
  const hits = inSprint.filter((p) => (p.views ?? 0) >= 100_000).length
  const goals = studio.channels.map(dayGoal).filter(Boolean).join(' + ')

  const clockText =
    sprint && clock
      ? clock.phase === 'now'
        ? t('studio.sprintsView.clockNow', { day: clock.day, total: clock.total, left: clock.left })
        : clock.phase === 'next'
          ? t('studio.sprintsView.clockNext', { day: monthDay(sprint.starts), total: clock.total })
          : t('studio.sprintsView.clockPast', { day: monthDay(sprint.ends) })
      : null
  const goalLine = sprint
    ? `${
        sprint.goal ||
        (sprint.target
          ? t('studio.sprintsView.goalBy', {
              goal: /\d/.test(label) ? label : `${formatNumber(sprint.target)} ${label}`,
              day: titleDay(sprint.ends),
            })
          : '')
      }${pace !== null ? t('studio.sprintsView.paceNeeded', { pace: formatNumber(pace) }) : ''}`
    : t('studio.sprintsView.whatIsASprint')

  return (
    <Page
      bar={
        <PageBar
          path={[studio.studio.name.toLocaleUpperCase(language), t('studio.sprintsView.sprints')]}
          tags={clockText ? <span className="pagebar-k">{clockText}</span> : undefined}
          title={sprint?.name ?? t('studio.sprintsView.sprints2')}
          sub={goalLine}
        >
          {canEdit && sprint && (
            <Button size="sm" className="pv-btn" onClick={() => set({ panel: 'edit' })}>
              {t('studio.sprintsView.edit')}
            </Button>
          )}
        </PageBar>
      }
      panel={
        canEdit &&
        (panel === 'new' || (panel === 'edit' && sprint)) && (
          <SprintPanel
            key={panel === 'edit' ? sprint?.id : 'new'}
            ws={ws}
            {...(panel === 'edit' && sprint ? { sprint } : {})}
            onClose={() => set({ panel: null })}
            onSaved={(id) => set({ panel: null, sprint: id })}
          />
        )
      }
    >
      <PageBody columns className="sprint-layout">
        <PageColumn as="nav" label={t('studio.sprintsView.sprints2')} className="sprint-nav">
          <span className="sprint-nav-k">{t('studio.sprintsView.sprints')}</span>
          {list.map((s) => {
            const c = sprintClock(s, today)
            return (
              <Link
                key={s.id}
                to={`?sprint=${encodeURIComponent(s.id)}`}
                className={`sprint-nav-item${s.id === sprint?.id ? ' on' : ''}`}
                aria-current={s.id === sprint?.id || undefined}
              >
                <span className="sprint-nav-n" dir="auto">
                  {s.name}
                </span>
                <span className="sprint-nav-d">
                  {PHASE[c.phase].toLocaleUpperCase(language)} · {monthDay(s.starts)} – {monthDay(s.ends)}
                </span>
              </Link>
            )
          })}
          {canEdit && (
            <Button size="sm" className="sprint-new" onClick={() => set({ panel: 'new' })}>
              {t('studio.sprintsView.newSprint')}
            </Button>
          )}
        </PageColumn>
        <PageColumn as="section" className="sprint-main">
          {sprint && clock && (
            <>
              <div className="sprint-kpis">
                {sprint.target && (
                  <section className="dash-card dash-stat">
                    <span className="dash-k">
                      {(sprint.targetLabel || t('studio.sprintsView.progress')).toLocaleUpperCase(language)}
                    </span>
                    <span className="sprint-v">{formatNumber(last?.value ?? 0)}</span>
                    <span className="sprint-track">
                      <span style={{ width: `${Math.min(100, ((last?.value ?? 0) / sprint.target) * 100)}%` }} />
                    </span>
                    <span className="dash-mono">
                      {t('studio.sprintsView.ofLocalestringUppercase', {
                        target: formatNumber(sprint.target),
                        label: label.toLocaleUpperCase(language),
                      })}
                    </span>
                  </section>
                )}
                <section className="dash-card dash-stat">
                  <span className="dash-k">{t('studio.sprintsView.postedThisSprint')}</span>
                  <span className="sprint-v">
                    {posted}
                    {target ? ` / ${target}` : ''}
                  </span>
                  <span className="sprint-track">
                    <span style={{ width: target ? `${Math.min(100, (posted / target) * 100)}%` : 0 }} />
                  </span>
                  <span className="dash-mono">
                    {goals
                      ? t('studio.sprintsView.targetUppercase', { label: goals.toLocaleUpperCase(language) })
                      : t('studio.sprintsView.noDailyGoalSet')}
                  </span>
                </section>
                <section className="dash-card dash-stat">
                  <span className="dash-k">{t('studio.sprintsView.hitsAbove100kViews')}</span>
                  <span className="sprint-v">{hits}</span>
                  <span className="sprint-track">
                    <span style={{ width: `${Math.min(100, hits * 20)}%` }} />
                  </span>
                  <span className="dash-mono">{t('studio.sprintsView.viewsAt24H')}</span>
                </section>
              </div>
              <SprintProgress key={sprint.id} ws={ws} sprint={sprint} today={today} canType={canEdit} />
              <SprintPieces
                key={`${sprint.id}:${pieces.filter((p) => p.sprintId === sprint.id).length}`}
                ws={ws}
                studio={studio}
                sprint={sprint}
                pieces={pieces}
                others={list.filter((s) => s.id !== sprint.id && sprintClock(s, today).phase !== 'past')}
                ended={clock.phase === 'past' || clock.left === 0}
                progress={
                  sprint.target
                    ? {
                        value: formatNumber(last?.value ?? 0),
                        label: t('studio.sprintsView.labelGoal', {
                          label: (sprint.targetLabel || t('studio.sprintsView.progress')).toLocaleUpperCase(language),
                          target: formatNumber(sprint.target),
                        }),
                      }
                    : null
                }
                canEdit={canEdit}
              />
            </>
          )}
        </PageColumn>
      </PageBody>
    </Page>
  )
}
