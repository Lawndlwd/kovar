import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { api } from '../api'
import { registerPasskey, withPasskeyCheck } from '../auth/passkeys'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { useConfirm, useToast } from '../components/Dialog'
import { RecoveryCodes } from '../components/RecoveryCodes'
import { TextInput } from '../components/TextInput'
import { passkeyError } from '../helpers/auth'
import { t } from '../i18n/t'
import { PasskeyRow } from './PasskeyRow'
import { SessionRow } from './SessionRow'

/**
 * Who can get in: passkeys (add one per device, remove lost ones), signed-in browsers, recovery
 * codes. Changing passkeys or codes asks for a passkey again when the last check is old.
 */
export function SecurityPanel() {
  const qc = useQueryClient()
  const confirm = useConfirm()
  const toast = useToast()
  const passkeys = useQuery({ queryKey: ['auth', 'passkeys'], queryFn: api.passkeys })
  const sessions = useQuery({ queryKey: ['auth', 'sessions'], queryFn: api.authSessions })
  const status = useQuery({ queryKey: ['auth', 'status'], queryFn: api.authStatus })
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [codes, setCodes] = useState<string[] | null>(null)

  const run = async (action: () => Promise<unknown>, done?: string) => {
    setBusy(true)
    try {
      await action()
      if (done) toast(done)
    } catch (err) {
      toast(passkeyError(err), 'bad')
    } finally {
      setBusy(false)
      await qc.invalidateQueries({ queryKey: ['auth'] })
    }
  }

  if (codes)
    return (
      <Card title={t('settings.securityPanel.newRecoveryCodes')} meta={t('settings.securityPanel.shownOnce')}>
        <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />
      </Card>
    )

  const left = status.data?.recoveryCodesLeft
  return (
    <Card title={t('settings.securityPanel.security')} meta={t('settings.securityPanel.passkeysSessionsRecovery')}>
      <div className="col g16">
        <div className="col">
          <span className="flabel">{t('settings.securityPanel.passkeys')}</span>
          {passkeys.data?.map((p) => (
            <PasskeyRow
              key={p.id}
              passkey={p}
              onRemove={async () => {
                const ok = await confirm({
                  title: t('settings.securityPanel.removeName', { name: p.name }),
                  body: t('settings.securityPanel.thatDeviceWillNo'),
                  confirmLabel: t('settings.securityPanel.removePasskey'),
                  destructive: true,
                })
                if (ok)
                  await run(
                    () => withPasskeyCheck(() => api.removePasskey(p.id)),
                    t('settings.securityPanel.passkeyRemoved'),
                  )
              }}
            />
          ))}
          <form
            className="row g8"
            style={{ marginTop: 'var(--sp-3)' }}
            onSubmit={(e) => {
              e.preventDefault()
              void run(
                () => withPasskeyCheck(() => registerPasskey(name.trim())),
                t('settings.securityPanel.passkeyAdded'),
              ).then(() => setName(''))
            }}
          >
            <TextInput
              compact
              className="grow"
              placeholder={t('settings.securityPanel.nameEGIphone')}
              aria-label={t('settings.securityPanel.newPasskeyName')}
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Button type="submit" size="sm" busy={busy}>
              {t('settings.securityPanel.addPasskey')}
            </Button>
          </form>
          <span className="help">{t('settings.securityPanel.addOnePerDevice')}</span>
        </div>

        <div className="col">
          <span className="flabel">{t('settings.securityPanel.signedInBrowsers')}</span>
          {sessions.data?.map((s) => (
            <SessionRow
              key={s.id}
              session={s}
              onRevoke={() =>
                void run(async () => {
                  await api.revokeSession(s.id)
                  if (s.current) window.location.assign('/login')
                }, t('settings.securityPanel.signedOut'))
              }
            />
          ))}
        </div>

        <div className="row g8 wrap">
          <Button
            size="sm"
            busy={busy}
            onClick={() => void run(api.revokeOtherSessions, t('settings.securityPanel.otherBrowsersSignedOut'))}
          >
            {t('settings.securityPanel.signOutEverywhereElse')}
          </Button>
          <Button
            size="sm"
            busy={busy}
            onClick={() => void run(async () => setCodes((await withPasskeyCheck(api.newRecoveryCodes)).recoveryCodes))}
          >
            {t('settings.securityPanel.newRecoveryCodes')}
            {left === undefined ? '' : t('settings.securityPanel.leftLeft', { left })}
          </Button>
          <span className="grow" />
          <Button
            size="sm"
            variant="danger"
            onClick={() =>
              void api.logout().finally(() => {
                window.location.assign('/login')
              })
            }
          >
            {t('settings.securityPanel.signOut')}
          </Button>
        </div>
      </div>
    </Card>
  )
}
