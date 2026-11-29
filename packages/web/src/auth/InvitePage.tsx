import { startRegistration } from '@simplewebauthn/browser'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'

import { api } from '../api'
import { Button } from '../components/Button'
import { ButtonLink } from '../components/ButtonLink'
import { RecoveryCodes } from '../components/RecoveryCodes'
import { TextInput } from '../components/TextInput'
import { Wordmark } from '../components/Wordmark'
import { passkeyError } from '../helpers/auth'
import { inviteRole, inviteSees, inviteTitle } from '../helpers/invite'
import { wsUrl } from '../helpers/urls'
import { t } from '../i18n/t'

/** Into the studio they were invited to, or the start page. */
const enter = (workspace: string | null) => window.location.replace(workspace ? wsUrl(workspace, 'studio') : '/')

/**
 * Joining from an invite link, as the design's Sign in page: "Join <studio>", who invited you, your
 * role and what you'll see, your name, then a passkey. A link that no longer works says so, and
 * offers to sign in instead.
 */
export function InvitePage() {
  const { code } = useParams<{ code: string }>()
  // Who the invite is for and where it leads, to greet them (and fill their name in).
  const query = useQuery({
    queryKey: ['invite', code],
    queryFn: () => api.inviteInfo(code ?? ''),
    enabled: !!code,
    retry: false,
  })
  const info = query.data
  const [typed, setTyped] = useState<string | null>(null)
  const name = typed ?? info?.name ?? ''
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [codes, setCodes] = useState<string[] | null>(null)
  const [workspace, setWorkspace] = useState<string | null>(null)

  const accept = async () => {
    if (!code) return
    setBusy(true)
    setErr('')
    try {
      const optionsJSON = await api.inviteOptions(code)
      const response = await startRegistration({ optionsJSON })
      const result = await api.inviteVerify(code, response, name.trim() || t('auth.invitePage.teamMember'))
      setCodes(result.recoveryCodes)
      setWorkspace(result.workspace ?? null)
    } catch (caught) {
      setErr(passkeyError(caught))
    } finally {
      setBusy(false)
    }
  }

  let body
  if (codes) {
    body = (
      <>
        <h1 className="join-h">{t('auth.invitePage.saveYourRecoveryCodes')}</h1>
        <RecoveryCodes codes={codes} onDone={() => enter(workspace)} />
      </>
    )
  } else if (query.isError || !code) {
    body = (
      <>
        <h1 className="join-h small">{t('auth.invitePage.thisInviteHasExpired')}</h1>
        <span className="join-p">{t('auth.invitePage.invitesWorkFor7')}</span>
        <ButtonLink className="join-alt" to="/login">
          {t('auth.invitePage.iAlreadyHaveA')}
        </ButtonLink>
      </>
    )
  } else {
    body = (
      <form
        className="join-form"
        onSubmit={(e) => {
          e.preventDefault()
          void accept()
        }}
      >
        <h1 className="join-h">{inviteTitle(info)}</h1>
        {info ? (
          <div className="join-facts">
            {info.invitedBy && (
              <>
                <span className="dash-k">{t('auth.invitePage.invitedBy')}</span>
                <span dir="auto">{info.invitedBy}</span>
              </>
            )}
            <span className="dash-k">{t('auth.invitePage.yourRole')}</span>
            <span>{inviteRole(info)}</span>
            {info.studioRole && (
              <>
                <span className="dash-k">{t('auth.invitePage.youSee')}</span>
                <span dir="auto">{inviteSees(info.sees)}</span>
              </>
            )}
            {info.note && (
              <>
                <span className="dash-k">{t('auth.invitePage.note')}</span>
                <span dir="auto">{info.note}</span>
              </>
            )}
          </div>
        ) : (
          <div className="skel" style={{ height: 96 }} />
        )}
        <label className="join-field">
          <span className="dash-k">{t('auth.invitePage.yourName')}</span>
          <TextInput
            autoFocus
            className="join-input"
            placeholder={t('auth.invitePage.eGDana')}
            value={name}
            maxLength={60}
            invalid={!!err}
            onChange={(e) => setTyped(e.target.value)}
          />
        </label>
        {err && <span className="danger-t small">{err}</span>}
        <Button type="submit" variant="primary" className="join-go" busy={busy}>
          {t('auth.invitePage.createAPasskeyJoin')}
        </Button>
        <span className="join-p small">{t('auth.invitePage.noPasswordYourPhone')}</span>
      </form>
    )
  }

  return (
    <div className="z app-root join">
      <div className="join-in">
        <Wordmark />
        {body}
      </div>
    </div>
  )
}
