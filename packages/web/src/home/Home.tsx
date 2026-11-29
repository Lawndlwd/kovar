import { useQuery } from '@tanstack/react-query'
import { Navigate } from 'react-router'

import { api } from '../api'
import { Trans } from '../components/Trans'
import { Wordmark } from '../components/Wordmark'
import { t } from '../i18n/t'
import { readPref } from '../shell/prefs'
import { NewWorkspaceForm } from './NewWorkspaceForm'

export function Home() {
  const { data, isLoading, error } = useQuery({ queryKey: ['workspaces'], queryFn: api.workspaces })
  if (data?.length) {
    const last = readPref('kovar:lastWorkspace', '')
    const target = data.find((w) => w.name === last) ?? data[0]
    if (target) return <Navigate to={`/w/${encodeURIComponent(target.name)}/studio`} replace />
  }
  return (
    <div className="z app-root welcome">
      <div className="welcome-in col g24">
        <Wordmark />
        {isLoading ? (
          <div className="skel" style={{ height: 56, width: 320 }} />
        ) : error ? (
          <p className="lede danger-t">{error.message}</p>
        ) : (
          <>
            <div className="col g12">
              <h1 className="display">{t('home.home.startAWorkspace')}</h1>
              <p className="lede">
                <Trans k="home.home.lede" tags={{ b: (c) => <b>{c}</b> }} />
              </p>
            </div>
            <section className="card plain">
              <NewWorkspaceForm />
            </section>
          </>
        )}
      </div>
    </div>
  )
}
