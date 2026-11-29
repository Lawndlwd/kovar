import { TextButton } from '../components/TextButton'
import { ago } from '../helpers/dates'
import { t } from '../i18n/t'
import type { Passkey } from '../types/auth'

export function PasskeyRow({ passkey, onRemove }: { passkey: Passkey; onRemove: () => void }) {
  return (
    <div className="lr">
      <span className="grow trunc">{passkey.name}</span>
      <span className="mono-s muted">
        {t('settings.passkeyRow.addedAgo', { ago: ago(new Date(passkey.createdAt)) })}
        {passkey.lastUsedAt
          ? t('settings.passkeyRow.usedAgo', { ago: ago(new Date(passkey.lastUsedAt)) })
          : t('settings.passkeyRow.neverUsed')}
      </span>
      <TextButton className="danger-t" onClick={onRemove}>
        {t('settings.passkeyRow.remove')}
      </TextButton>
    </div>
  )
}
