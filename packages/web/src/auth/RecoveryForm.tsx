import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { Field } from '../components/Field'
import { TextInput } from '../components/TextInput'
import { errorMessage } from '../helpers/format'
import { t } from '../i18n/t'

/** Sign in with a one-time recovery code when no passkey is at hand. */
export function RecoveryForm({ onSignedIn }: { onSignedIn: () => void }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="col g12"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setErr('')
        try {
          await api.recoverySignIn(code)
          onSignedIn()
        } catch (caught) {
          setErr(errorMessage(caught))
        } finally {
          setBusy(false)
        }
      }}
    >
      <Field label={t('auth.recoveryForm.recoveryCode')} error={err} help={t('auth.recoveryForm.eachCodeWorksOnce')}>
        <TextInput
          autoFocus
          mono
          autoComplete="one-time-code"
          placeholder={t('auth.recoveryForm.xxxxXxxxXxxxXxxx')}
          value={code}
          invalid={!!err}
          onChange={(e) => setCode(e.target.value)}
        />
      </Field>
      <Button type="submit" variant="primary" busy={busy} disabled={!code.trim()}>
        {t('auth.recoveryForm.signIn')}
      </Button>
    </form>
  )
}
