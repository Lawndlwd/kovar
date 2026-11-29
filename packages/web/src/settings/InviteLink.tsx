import { Button } from '../components/Button'
import { useToast } from '../components/Dialog'
import { displayLocale, t } from '../i18n/t'
import type { InviteResult } from '../types/mail'

/** A new invite: whether the email went, and its link to share by hand. */
export function InviteLink({ result, onDone }: { result: InviteResult; onDone: () => void }) {
  const toast = useToast()
  const until = new Date(result.expiresAt).toLocaleDateString(displayLocale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return (
    <div className="col g8">
      {result.sent ? (
        <span className="small">
          {t('settings.inviteLink.emailedToEmailYou', { email: result.email ?? '', until })}
        </span>
      ) : (
        <>
          {result.sendError && (
            <span className="help err">{t('settings.inviteLink.theEmailDidnT', { sendError: result.sendError })}</span>
          )}
          <span className="small">{t('settings.inviteLink.shareThisLinkIt', { until })}</span>
        </>
      )}
      <code className="mono-s" style={{ wordBreak: 'break-all', userSelect: 'all' }}>
        {result.link}
      </code>
      <div className="row g8">
        <Button
          size="sm"
          onClick={() => {
            void navigator.clipboard.writeText(result.link)
            toast(t('common.copied'))
          }}
        >
          {t('settings.inviteLink.copyLink')}
        </Button>
        <Button size="sm" onClick={onDone}>
          {t('settings.inviteLink.done')}
        </Button>
      </div>
    </div>
  )
}
