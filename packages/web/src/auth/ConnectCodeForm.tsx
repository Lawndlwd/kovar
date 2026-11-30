import { useState } from 'react'

import { Button } from '../components/Button'
import { TextInput } from '../components/TextInput'
import { t } from '../i18n/t'

/** Typing the code an agent shows in its terminal, when the page was opened without it. */
export function ConnectCodeForm({ onCode }: { onCode: (code: string) => void }) {
  const [code, setCode] = useState('')
  return (
    <form
      className="join-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (code.trim()) onCode(code.trim().toUpperCase())
      }}
    >
      <label className="join-field">
        <span className="dash-k">{t('auth.connectCodeForm.theCode')}</span>
        <TextInput
          autoFocus
          className="join-input connect-code-input"
          placeholder={t('auth.connectCodeForm.example')}
          autoComplete="off"
          spellCheck={false}
          maxLength={12}
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      <Button type="submit" variant="primary" className="join-go" disabled={!code.trim()}>
        {t('auth.connectCodeForm.continue')}
      </Button>
    </form>
  )
}
