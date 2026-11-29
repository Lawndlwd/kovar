import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'

import type { SettingsSection } from '../helpers/settingsSections'
import { ContactImportPanel } from '../settings/ContactImportPanel'
import { ContactPanel } from '../settings/ContactPanel'
import { EmailSendPanel } from '../settings/EmailSendPanel'
import { EmailTemplatePanel } from '../settings/EmailTemplatePanel'
import { MailTemplatePanel } from '../settings/MailTemplatePanel'
import { useContacts } from './useContacts'
import { useEmailTemplates } from './useEmailTemplates'
import { useMail } from './useMail'

/**
 * What opens beside a settings section, named in the address so it survives a reload: an email's
 * words in Mail (?template=invite), a contact or the import (?contact=<id>|new, ?import=1), a
 * template or sending one (?email=<id>|new, ?send=<id>). `open` replaces what is open.
 */
export function useSettingsPanel(section: SettingsSection, ws: string) {
  const [params, setParams] = useSearchParams()
  const close = () => setParams({})
  const open = (next: Record<string, string>) => setParams(next)
  const get = (key: string) => params.get(key)

  const mailKind = section === 'mail' ? get('template') : null
  const contactId = section === 'contacts' ? get('contact') : null
  const importing = section === 'contacts' && get('import') !== null
  const emailId = section === 'emails' ? get('email') : null
  const sendId = section === 'emails' ? get('send') : null

  const mailTemplate = useMail(mailKind !== null).settings.data?.templates.find((x) => x.kind === mailKind)
  const contacts = useContacts(ws, contactId !== null).data
  const templates = useEmailTemplates(ws, emailId !== null || sendId !== null).data

  let panel: ReactNode | undefined
  if (mailTemplate) panel = <MailTemplatePanel key={mailTemplate.kind} template={mailTemplate} onClose={close} />
  else if (importing) panel = <ContactImportPanel ws={ws} onClose={close} />
  else if (contactId === 'new')
    panel = <ContactPanel key="new" ws={ws} contact={undefined} tags={tagsOf(contacts)} onClose={close} />
  else if (contactId !== null) {
    const contact = contacts?.find((c) => c.id === contactId)
    if (contact)
      panel = <ContactPanel key={contact.id} ws={ws} contact={contact} tags={tagsOf(contacts)} onClose={close} />
  } else if (emailId !== null) {
    const template = emailId === 'new' ? undefined : templates?.find((x) => x.id === emailId)
    if (emailId === 'new' || template)
      panel = (
        <EmailTemplatePanel
          key={template?.id ?? 'new'}
          ws={ws}
          template={template}
          onClose={close}
          onSend={(id) => open({ send: id })}
        />
      )
  } else if (sendId !== null) {
    const template = templates?.find((x) => x.id === sendId)
    if (template) panel = <EmailSendPanel key={template.id} ws={ws} template={template} onClose={close} />
  }
  return { panel, open }
}

const tagsOf = (contacts: Array<{ tags: string[] }> | undefined) =>
  [...new Set((contacts ?? []).flatMap((c) => c.tags))].toSorted()
