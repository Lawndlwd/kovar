import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'

import { api } from '../api'
import { RecoveryCodes } from '../components/RecoveryCodes'
import { Wordmark } from '../components/Wordmark'
import { safeNext } from '../helpers/auth'
import { t } from '../i18n/t'
import { PasskeySignIn } from './PasskeySignIn'
import { SetupForm } from './SetupForm'

/** The only page reachable without a session: sign in, or set up the first passkey. */
export function LoginPage() {
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const status = useQuery({ queryKey: ['auth', 'status'], queryFn: api.authStatus, retry: false })
  const [codes, setCodes] = useState<string[] | null>(null)
  // After signing in: a full load, so nothing fetched while signed out lingers.
  const enter = () => window.location.replace(next)

  let body
  if (codes) body = <RecoveryCodes codes={codes} onDone={enter} />
  else if (status.isLoading) body = <div className="skel" style={{ height: 44 }} />
  else if (status.error) body = <p className="lede danger-t">{status.error.message}</p>
  else if (status.data?.authenticated) return <Navigate to={next} replace />
  else if (status.data?.setupRequired) body = <SetupForm onDone={setCodes} />
  else body = <PasskeySignIn onSignedIn={enter} />

  return (
    <div className="z app-root join">
      <div className="join-in">
        <Wordmark />
        <h1 className="join-h">
          {codes
            ? t('auth.loginPage.saveYourRecoveryCodes')
            : status.data?.setupRequired
              ? t('auth.loginPage.setUpKovar')
              : t('auth.loginPage.signIn')}
        </h1>
        <span className="join-p">{t('auth.loginPage.privateWorkspacePasskeysOnly')}</span>
        <div className="join-form">{body}</div>
      </div>
    </div>
  )
}
