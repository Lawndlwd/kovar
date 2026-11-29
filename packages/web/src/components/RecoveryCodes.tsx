import { useState } from 'react'

import { t } from '../i18n/t'
import { Button } from './Button'
import { Toggle } from './Toggle'

/**
 * Recovery codes, shown once: copy or download them, confirm they're saved, continue. Each code
 * signs in one time when no passkey is at hand.
 */
export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const text = `${t('components.recoveryCodes.fileHeading')}\n\n${codes.join('\n')}\n`
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'kovar-recovery-codes.txt'
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="col g16">
      <p className="small" style={{ margin: 0 }}>
        {t('components.recoveryCodes.ifYouLoseYour')}
      </p>
      <ol className="recovery-codes">
        {codes.map((c) => (
          <li key={c} className="mono">
            {c}
          </li>
        ))}
      </ol>
      <div className="row g8 wrap">
        <Button
          size="sm"
          onClick={() =>
            void navigator.clipboard.writeText(text).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        >
          {copied ? t('common.copied') : t('components.recoveryCodes.copy')}
        </Button>
        <Button size="sm" onClick={download}>
          {t('components.recoveryCodes.downloadTxt')}
        </Button>
      </div>
      <div className="row between g12 wrap">
        <span className="row g8 small">
          <Toggle label={t('components.recoveryCodes.iSavedMyRecovery')} checked={saved} onChange={setSaved} />
          {t('components.recoveryCodes.iSavedThemSomewhere')}
        </span>
        <Button variant="primary" disabled={!saved} onClick={onDone}>
          {t('components.recoveryCodes.continue')}
        </Button>
      </div>
    </div>
  )
}
