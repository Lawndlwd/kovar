import { TextButton } from '../components/TextButton'
import { deviceName } from '../helpers/auth'
import { ago } from '../helpers/dates'
import { t } from '../i18n/t'
import type { AuthSession } from '../types/auth'

export function SessionRow({ session, onRevoke }: { session: AuthSession; onRevoke: () => void }) {
  return (
    <div className="lr">
      <span className="grow trunc" title={session.userAgent}>
        {deviceName(session.userAgent)}
        {session.current && (
          <span className="tag" style={{ marginInlineStart: 'var(--sp-2)', height: 20 }}>
            {t('settings.sessionRow.thisDevice')}
          </span>
        )}
      </span>
      <span className="mono-s muted">
        {t('settings.sessionRow.ipActiveAgo', { ip: session.ip, ago: ago(new Date(session.lastSeenAt)) })}
      </span>
      <TextButton className="danger-t" onClick={onRevoke}>
        {t('settings.sessionRow.signOut')}
      </TextButton>
    </div>
  )
}
