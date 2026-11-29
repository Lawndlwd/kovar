import { Card } from '../components/Card'
import { TextButton } from '../components/TextButton'
import { useMail } from '../hooks/useMail'
import { useCurrentUser } from '../hooks/useUsers'
import { t } from '../i18n/t'
import { SmtpForm } from './SmtpForm'

/**
 * Settings › Mail (owners): how kovar sends email, and the emails it sends. A template opens in a
 * side panel (`onOpen`).
 */
export function MailSection({ onOpen }: { onOpen: (kind: string) => void }) {
  const { settings } = useMail()
  const me = useCurrentUser()
  const data = settings.data
  if (!data) return settings.isLoading ? <div className="skel" style={{ height: 240 }} /> : null
  return (
    <>
      <Card
        title={t('settings.mailSection.sending')}
        meta={data.configured ? t('settings.mailSection.ready') : t('settings.mailSection.notSetUp')}
      >
        <SmtpForm saved={data.smtp} myEmail={me?.email ?? null} />
      </Card>
      <Card title={t('settings.mailSection.emails')} meta={t('settings.mailSection.whatKovarSends')}>
        <div className="col">
          {data.templates.map((template) => (
            <div key={template.kind} className="row between g12 mail-row">
              <div className="col g2" style={{ minWidth: 0 }}>
                <span>{template.label}</span>
                <span className="small muted trunc">{template.subject}</span>
              </div>
              <span className="mono-s muted">
                {template.custom ? t('settings.mailSection.yourWords') : t('settings.mailSection.kovarSWords')}
              </span>
              <TextButton onClick={() => onOpen(template.kind)}>{t('settings.mailSection.edit')}</TextButton>
            </div>
          ))}
        </div>
      </Card>
    </>
  )
}
