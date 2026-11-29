import { Button } from '../components/Button'
import { ButtonLink } from '../components/ButtonLink'
import { Card } from '../components/Card'
import { TextButton } from '../components/TextButton'
import { wsUrl } from '../helpers/urls'
import { useDeleteEmailTemplate } from '../hooks/useDeleteEmailTemplate'
import { useEmails } from '../hooks/useEmails'
import { useEmailTemplates } from '../hooks/useEmailTemplates'
import { t } from '../i18n/t'
import { IconPlus } from '../icons'
import { EmailHistory } from './EmailHistory'

/**
 * Settings › Emails: the studio's templates (each edited, or sent to some contacts, beside the page)
 * and what it sent. Sending needs email set up in Settings › Mail.
 */
export function EmailsSection({
  ws,
  owner,
  onOpen,
}: {
  ws: string
  owner: boolean
  onOpen: (params: Record<string, string>) => void
}) {
  const templates = useEmailTemplates(ws)
  const deleteTemplate = useDeleteEmailTemplate(ws)
  const emails = useEmails(ws).data
  return (
    <>
      {emails && !emails.configured && (
        <Card title={t('settings.emailsSection.notSetUp')}>
          <div className="row between wrap g12">
            <span className="small muted">
              {owner ? t('settings.emailsSection.setUpOwner') : t('settings.emailsSection.setUpAskOwner')}
            </span>
            {owner && (
              <ButtonLink size="sm" to={wsUrl(ws, 'settings/mail')}>
                {t('settings.emailsSection.openMail')}
              </ButtonLink>
            )}
          </div>
        </Card>
      )}
      <section className="col g12">
        <div className="row between wrap g8">
          <span className="flabel">{t('settings.emailsSection.templates')}</span>
          <Button variant="primary" onClick={() => onOpen({ email: 'new' })}>
            <IconPlus size={13} />
            {t('settings.emailsSection.newTemplate')}
          </Button>
        </div>
        {templates.data?.length === 0 && <p className="small muted">{t('settings.emailsSection.noTemplates')}</p>}
        <div className="set-cards">
          {templates.data?.map((tpl) => (
            <section key={tpl.id} className="set-card">
              <b className="set-card-n" dir="auto">
                {tpl.name}
              </b>
              <span className="set-card-l muted trunc" dir="auto">
                {tpl.subject}
              </span>
              <span className="row g12">
                <TextButton className="set-card-edit" onClick={() => onOpen({ email: tpl.id })}>
                  {t('settings.emailsSection.edit')}
                </TextButton>
                <TextButton className="set-card-edit" onClick={() => onOpen({ send: tpl.id })}>
                  {t('settings.emailsSection.send')}
                </TextButton>
                <TextButton className="set-card-edit danger-t" onClick={() => void deleteTemplate(tpl)}>
                  {t('settings.emailsSection.delete')}
                </TextButton>
              </span>
            </section>
          ))}
        </div>
      </section>
      {emails && (
        <section className="col g8">
          <span className="flabel">
            {emails.configured
              ? t('settings.emailsSection.sent', { left: emails.left, limit: emails.dailyLimit })
              : t('settings.emailsSection.sentPlain')}
          </span>
          <EmailHistory sends={emails.sends} />
        </section>
      )}
    </>
  )
}
