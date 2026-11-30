import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'

import { api } from '../api'
import { ButtonLink } from '../components/ButtonLink'
import { Wordmark } from '../components/Wordmark'
import { t } from '../i18n/t'
import { ConnectCodeForm } from './ConnectCodeForm'
import { ConnectForm } from './ConnectForm'

/**
 * Where a member approves an agent that runs `kovar login` (/connect?code=…): signed in as usual
 * (the gate sends a signed-out visitor to sign in first, then back here). Opened without a code, it
 * asks for the one the terminal shows.
 */
export function ConnectPage() {
  const [params, setParams] = useSearchParams()
  const code = params.get('code') ?? ''
  const request = useQuery({
    queryKey: ['agent-request', code],
    queryFn: () => api.agentRequest(code),
    enabled: !!code,
    retry: false,
  })
  const [done, setDone] = useState<{ outcome: 'approved' | 'denied'; name: string } | null>(null)

  let body
  if (done)
    body = (
      <>
        <h1 className="join-h small">
          {done.outcome === 'approved' ? t('auth.connectPage.approved') : t('auth.connectPage.declined')}
        </h1>
        <span className="join-p">
          {done.outcome === 'approved'
            ? t('auth.connectPage.backToYourTerminal', { name: done.name })
            : t('auth.connectPage.nothingWasShared')}
        </span>
        <ButtonLink className="join-alt" to="/">
          {t('auth.connectPage.openKovar')}
        </ButtonLink>
      </>
    )
  else if (!code)
    body = (
      <>
        <h1 className="join-h small">{t('auth.connectPage.connectAnAgent')}</h1>
        <span className="join-p">{t('auth.connectPage.typeTheCode')}</span>
        <ConnectCodeForm onCode={(c) => setParams({ code: c })} />
      </>
    )
  else if (request.isLoading) body = <div className="skel" style={{ height: 240 }} />
  else if (request.error || !request.data)
    body = (
      <>
        <h1 className="join-h small">{t('auth.connectPage.thisCodeHasExpired')}</h1>
        <span className="join-p">{t('auth.connectPage.codesWorkFor')}</span>
        <ButtonLink className="join-alt" to="/connect">
          {t('auth.connectPage.typeAnotherCode')}
        </ButtonLink>
      </>
    )
  else body = <ConnectForm code={code} request={request.data} onDone={(outcome, name) => setDone({ outcome, name })} />

  return (
    // The approval form is taller than a phone's screen: this page scrolls (sign-in pages don't need to).
    <div className="z app-root join connect">
      <div className="join-in">
        <Wordmark />
        {body}
      </div>
    </div>
  )
}
