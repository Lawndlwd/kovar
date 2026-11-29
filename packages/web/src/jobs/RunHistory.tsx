import { useState } from 'react'

import { Select } from '../components/Select'
import { SessionLink } from '../components/SessionLink'
import { StatusBadge } from '../components/StatusBadge'
import { addDays, dayLabel, hhmm, relativeDayTime, startOfDay } from '../helpers/dates'
import { formatDuration } from '../helpers/format'
import { t } from '../i18n/t'
import type { JobRow } from '../types/jobs'
import type { RunEvent } from '../types/workspace'

export function RunHistory({ runs, jobs }: { runs: RunEvent[]; jobs: JobRow[] }) {
  const [job, setJob] = useState('__all')
  const [range, setRange] = useState('7')
  const now = new Date()
  const from = range === 'all' ? new Date(0) : startOfDay(addDays(now, -Number(range) + 1))
  const running = jobs.filter((j) => j.running)
  const shown = runs.filter((r) => r.time >= from && (job === '__all' || r.job === job)).slice(0, 100)
  const titleOf = (name: string) => runs.find((r) => r.job === name)?.title ?? name

  return (
    <section className="card plain">
      <div className="card-h">
        <span className="t">{t('jobs.runHistory.runHistory')}</span>
        <span className="row g8">
          <Select
            compact
            ariaLabel={t('jobs.runHistory.job')}
            className="select-inline"
            value={job}
            options={[
              { value: '__all', label: t('jobs.runHistory.allJobs'), text: t('jobs.runHistory.all') },
              ...jobs.map((j) => ({ value: j.name, label: titleOf(j.name), text: `${j.name} ${titleOf(j.name)}` })),
            ]}
            onChange={setJob}
          />
          <Select
            compact
            ariaLabel={t('jobs.runHistory.range')}
            className="select-inline"
            value={range}
            options={[
              { value: '1', label: t('common.today') },
              { value: '7', label: t('jobs.runHistory.last7Days') },
              { value: '30', label: t('jobs.runHistory.last30Days') },
              { value: 'all', label: t('jobs.runHistory.allTime') },
            ]}
            onChange={setRange}
          />
        </span>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th style={{ width: 150 }}>{t('jobs.runHistory.time')}</th>
              <th>{t('jobs.runHistory.job')}</th>
              <th style={{ width: 120 }}>{t('jobs.runHistory.status')}</th>
              <th style={{ width: 100 }}>{t('jobs.runHistory.trigger')}</th>
              <th style={{ width: 90 }}>{t('jobs.runHistory.duration')}</th>
              <th>{t('jobs.runHistory.summary')}</th>
              <th style={{ width: 150 }} aria-label={t('jobs.runHistory.actions')} />
            </tr>
          </thead>
          <tbody>
            {job === '__all' &&
              running.map((j) => (
                <tr key={`run:${j.name}`}>
                  <td className="mono-s">
                    {j.running ? relativeDayTime(new Date(j.running.started)) : t('jobs.runHistory.now')}
                  </td>
                  <td>{j.name}</td>
                  <td>
                    <StatusBadge state="running" />
                  </td>
                  <td className="mono-s muted">{j.running?.trigger ?? '—'}</td>
                  <td className="mono-s">…</td>
                  <td className="small muted">{t('jobs.runHistory.working')}</td>
                  <td>
                    {j.running?.sessionId && (
                      <SessionLink sessionId={j.running.sessionId}>{t('jobs.runHistory.openSession')}</SessionLink>
                    )}
                  </td>
                </tr>
              ))}
            {shown.map((r) => {
              const bad = r.run.status === 'failed'
              return (
                <tr key={`${r.job}:${r.run.ts}`} className={bad ? 'hl' : undefined}>
                  <td className="mono-s">
                    {dayLabel(r.time).slice(0, 6)} · {hhmm(r.time)}
                  </td>
                  <td>{r.title}</td>
                  <td>
                    <StatusBadge state={r.run.status} />
                  </td>
                  <td className={`mono-s${bad ? '' : ' muted'}`}>{r.run.trigger}</td>
                  <td className="mono-s">{formatDuration(r.run.durationMs)}</td>
                  <td className="small" style={{ color: bad ? 'var(--on-danger-soft)' : 'var(--ink-2)' }}>
                    <span className="clamp2">{r.run.summary}</span>
                  </td>
                  <td>
                    {r.run.sessionId && (
                      <SessionLink sessionId={r.run.sessionId}>{t('jobs.runHistory.openSession')}</SessionLink>
                    )}
                  </td>
                </tr>
              )
            })}
            {!shown.length && !running.length && (
              <tr>
                <td colSpan={7} className="small muted">
                  {t('jobs.runHistory.noRunsInThis')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
