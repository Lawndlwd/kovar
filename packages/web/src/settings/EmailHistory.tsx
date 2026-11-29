import { type RunState, StatusBadge } from '../components/StatusBadge'
import { relativeDayTime } from '../helpers/dates'
import { t } from '../i18n/t'
import type { EmailSend, EmailSendStatus } from '../types/outreach'

const STATE: Record<EmailSendStatus, { state: RunState; word: string }> = {
  queued: { state: 'scheduled', word: t('settings.emailHistory.queued') },
  sent: { state: 'ok', word: t('settings.emailHistory.sent') },
  failed: { state: 'failed', word: t('settings.emailHistory.failed') },
  skipped: { state: 'skipped', word: t('settings.emailHistory.unsubscribed') },
}

/** What the studio emailed its contacts, newest first: when, which template, to whom, and how it went. */
export function EmailHistory({ sends }: { sends: EmailSend[] }) {
  if (sends.length === 0) return <p className="small muted">{t('settings.emailHistory.none')}</p>
  return (
    <div className="set-table">
      {sends.map((s) => (
        <div key={s.id} className="email-row">
          <span className="small muted">{relativeDayTime(new Date(s.sentAt ?? s.createdAt))}</span>
          <span className="small trunc" dir="auto">
            {s.templateName}
          </span>
          <span className="small trunc">{s.email}</span>
          <span className="col g4">
            <StatusBadge state={STATE[s.status].state}>{STATE[s.status].word}</StatusBadge>
            {s.error && <span className="small muted">{s.error}</span>}
          </span>
        </div>
      ))}
    </div>
  )
}
