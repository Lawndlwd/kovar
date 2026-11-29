import { useState } from 'react'
import { useParams } from 'react-router'

import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { Page } from '../components/Page'
import { PageBar } from '../components/PageBar'
import { PageBody } from '../components/PageBody'
import { Segmented } from '../components/Segmented'
import { Trans } from '../components/Trans'
import { sameDay } from '../helpers/dates'
import { isFailedRun } from '../helpers/runs'
import { useWorkspaceData } from '../hooks/useWorkspaceData'
import { t, language } from '../i18n/t'
import { IconPopout } from '../icons'
import { useShell } from '../shell/ShellContext'
import { JobCard } from './JobCard'
import { RunHistory } from './RunHistory'

export function JobsView() {
  const { ws = '' } = useParams()
  const shell = useShell()
  const data = useWorkspaceData(ws)
  const [tab, setTab] = useState<'jobs' | 'history'>('jobs')
  const now = new Date()
  const failedToday = data.runs.filter((r) => sameDay(r.time, now) && isFailedRun(r.run.status)).length
  const running = data.jobs.filter((j) => j.running).length

  return (
    <Page
      bar={
        <PageBar
          path={[ws.toLocaleUpperCase(language), t('jobs.jobsView.jobs')]}
          title={t('common.jobs')}
          sub={<Trans k="jobs.jobsView.lede" tags={{ b: (c) => <b>{c}</b> }} />}
          aside={
            <>
              {failedToday > 0 && <Chip n={failedToday} label={t('jobs.jobsView.failedToday')} bad />}
              {running > 0 && <Chip n={running} label={t('common.running')} />}
            </>
          }
          main={
            <Segmented
              label={t('common.view')}
              value={tab}
              onChange={setTab}
              options={[
                { value: 'jobs', label: t('jobs.jobsView.jobsJobscount', { count: data.jobs.length }) },
                { value: 'history', label: t('jobs.jobsView.runHistory') },
              ]}
            />
          }
        >
          <Button variant="primary" onClick={() => shell.dock === 'rail' && shell.toggleDock()}>
            <IconPopout size={12} />
            {t('jobs.jobsView.newJobInChat')}
          </Button>
        </PageBar>
      }
    >
      <PageBody className="page col g24">
        {tab === 'jobs' ? (
          data.jobs.length ? (
            <div className="jobs-grid">
              {data.jobs.map((row) => (
                <JobCard key={row.name} ws={ws} row={row} />
              ))}
            </div>
          ) : (
            <section className="card plain" style={{ gap: 'var(--sp-2)' }}>
              <span className="h3">{t('jobs.jobsView.noJobsYet')}</span>
              <span className="small muted">{t('jobs.jobsView.askInChatE')}</span>
            </section>
          )
        ) : null}

        <RunHistory runs={data.runs} jobs={data.jobs} />
      </PageBody>
    </Page>
  )
}
