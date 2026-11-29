import { useState } from 'react'

import { Button } from '../components/Button'
import { Field } from '../components/Field'
import { TextInput } from '../components/TextInput'
import { Trans } from '../components/Trans'
import { passkeyError } from '../helpers/auth'
import { t } from '../i18n/t'
import { registerFirstPasskey } from './passkeys'

/** First visit: the setup code from the server log, then this device's passkey. */
export function SetupForm({ onDone }: { onDone: (recoveryCodes: string[]) => void }) {
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="col g16"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setErr('')
        try {
          onDone(await registerFirstPasskey(code, name.trim()))
        } catch (caught) {
          setErr(passkeyError(caught))
        } finally {
          setBusy(false)
        }
      }}
    >
      <p className="small" style={{ margin: 0 }}>
        <Trans k="auth.setupForm.noPasskeyYet" tags={{ b: (c) => <b>{c}</b> }} />
      </p>
      <Field label={t('auth.setupForm.setupCode2')} error={err}>
        <TextInput
          autoFocus
          mono
          autoComplete="one-time-code"
          placeholder={t('auth.setupForm.xxxxXxxxXxxxXxxx')}
          value={code}
          invalid={!!err}
          onChange={(e) => setCode(e.target.value)}
        />
      </Field>
      <Field label={t('auth.setupForm.nameThisPasskey')} help={t('auth.setupForm.soYouCanTell')}>
        <TextInput
          placeholder={t('auth.setupForm.eGMacbook')}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Button type="submit" variant="primary" busy={busy} disabled={!code.trim()}>
        {t('auth.setupForm.createPasskey')}
      </Button>
    </form>
  )
}
