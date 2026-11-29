import { useQueryClient } from '@tanstack/react-query'

import { api } from '../api'
import { Button } from '../components/Button'
import { useConfirm, useToast } from '../components/Dialog'
import { SessionLink } from '../components/SessionLink'
import { StatusBadge } from '../components/StatusBadge'
import { Toggle } from '../components/Toggle'
import { hhmm, relativeDayTime } from '../helpers/dates'
import { errorMessage, formatDuration } from '../helpers/format'
import { isFailedRun } from '../helpers/runs'
import { useRunJob } from '../hooks/useRunJob'
import { t } from '../i18n/t'
import { IconPlay, IconPopout, IconRetry, IconSpin } from '../icons'
import { useShell } from '../shell/ShellContext'
import type { JobRow } from '../types/jobs'
import { describeSchedule } from './helpers'

const NOTIFY: Record<string, string> = {
  always: t('jobs.jobCard.notify.always'),
  failure: t('jobs.jobCard.notify.failure'),
  never: t('jobs.jobCard.notify.never'),
}

export function JobCard({ ws, row }: { ws: string; row: JobRow }) {
  const qc = useQueryClient()
  const confirm = useConfirm()
  const toast = useToast()
  const job = row.job
  const last = row.lastRun
  const failed = last !== null && isFailedRun(last.status)
  const act = async (fn: () => Promise<unknown>, done?: string) => {
    try {
      await fn()
      if (done) toast(done)
    } catch (err) {
      toast(errorMessage(err), 'bad')
    } finally {
      void qc.invalidateQueries({ queryKey: ['jobs', ws] })
    }
  }
  const title = row.name
  const runJob = useRunJob(ws)
  const shell = useShell()
  const runNow = () => runJob(row.name).finally(() => void qc.invalidateQueries({ queryKey: ['jobs', ws] }))
  const running = row.running

  return (
    <article
      className="card"
      style={{ gap: 'var(--sp-4)', ...(failed || row.error ? { borderColor: 'var(--danger)' } : {}) }}
    >
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="col g8" style={{ minWidth: 0 }}>
          <h2 className="h3 trunc">{title}</h2>
          {job && (
            <div className="row g8 wrap">
              <span className="pill" style={{ height: 26 }}>
                {describeSchedule(job)}
              </span>
              <span className="mono-s muted">
                {job.schedule ? t('jobs.jobCard.cronSchedule', { schedule: job.schedule }) : ''}
                {job.timezone ?? ''}
              </span>
            </div>
          )}
        </div>
        {job && (
          <span className="row g8">
            <span className="mono-s">{job.enabled ? t('jobs.jobCard.on') : t('jobs.jobCard.off')}</span>
            <Toggle
              label={t('jobs.jobCard.nameEnabled', { name: row.name })}
              checked={job.enabled}
              onChange={(v) =>
                act(
                  () => api.setJobEnabled(ws, row.name, v),
                  v ? t('jobs.jobCard.jobEnabled') : t('jobs.jobCard.jobPaused'),
                )
              }
            />
          </span>
        )}
      </div>
      {row.error && (
        <p className="small danger-t" style={{ margin: 0 }}>
          {t('jobs.jobCard.invalidJobFileError', { error: row.error })}
        </p>
      )}
      {job && (
        <p className="small clamp2" style={{ margin: 0 }}>
          {job.instructions}
        </p>
      )}
      {job && (
        <div className="job-meta">
          <div className="col g4">
            <span className="flabel">
              {row.nextRuns.length > 1 ? t('jobs.jobCard.nextRuns') : t('jobs.jobCard.nextRun')}
            </span>
            {row.nextRuns.length ? (
              row.nextRuns.slice(0, 3).map((iso, i) => (
                <span key={iso} className={`mono-s${i ? ' muted' : ''}`}>
                  {relativeDayTime(new Date(iso))}
                </span>
              ))
            ) : (
              <span className="mono-s muted">{job.at ? t('jobs.jobCard.done') : t('jobs.jobCard.none')}</span>
            )}
          </div>
          <div className="col g6">
            <span className="flabel">{t('jobs.jobCard.lastRun')}</span>
            {last ? (
              <>
                <span style={{ alignSelf: 'flex-start' }}>
                  <StatusBadge state={last.status} />
                </span>
                <span className={`mono-s ${failed ? 'danger-t' : 'muted'} clamp2`}>
                  {relativeDayTime(new Date(last.ts))} ·{' '}
                  {failed ? last.summary.split('\n')[0] : formatDuration(last.durationMs)}
                </span>
              </>
            ) : (
              <span className="mono-s muted">{t('jobs.jobCard.neverRun')}</span>
            )}
          </div>
          <div className="col g6">
            <span className="flabel">{t('jobs.jobCard.contextNotify')}</span>
            <span className="row g4 wrap">
              {job.context.length ? (
                job.context.map((c) => (
                  <span key={c} className="tag" style={{ height: 22 }}>
                    {c}
                  </span>
                ))
              ) : (
                <span className="mono-s muted">{t('jobs.jobCard.wholeWorkspace')}</span>
              )}
            </span>
            <span className="mono-s muted">{NOTIFY[job.notify] ?? job.notify}</span>
          </div>
        </div>
      )}
      {running && (
        <div className="lr hl">
          <IconSpin size={13} sw={2} />
          <span className="grow small">
            {t('jobs.jobCard.runningSinceHhmm', { hhmm: hhmm(new Date(running.started)) })}
          </span>
        </div>
      )}
      <div className="row g8">
        {running ? (
          <Button variant="primary" size="sm" onClick={() => shell.openSession(running.sessionId)}>
            <IconPopout size={12} />
            {t('jobs.jobCard.watchItRun')}
          </Button>
        ) : (
          <Button variant="primary" size="sm" onClick={() => void runNow()}>
            {failed ? <IconRetry size={12} /> : <IconPlay size={11} />}
            {failed ? t('jobs.jobCard.retry') : t('jobs.jobCard.runNow')}
          </Button>
        )}
        <Button
          variant="danger"
          size="sm"
          onClick={async () => {
            const ok = await confirm({
              title: t('jobs.jobCard.deleteName', { name: row.name }),
              body: t('jobs.jobCard.theJobFileAnd'),
              confirmLabel: t('jobs.jobCard.deleteJob'),
              destructive: true,
            })
            if (ok) void act(() => api.deleteJob(ws, row.name), t('jobs.jobCard.deleted', { name: row.name }))
          }}
        >
          {t('common.delete')}
        </Button>
        {last?.sessionId && (
          <SessionLink sessionId={last.sessionId} style={{ marginInlineStart: 'auto' }}>
            {failed ? t('jobs.jobCard.failedSession') : t('jobs.jobCard.lastSession')}
          </SessionLink>
        )}
      </div>
    </article>
  )
}
