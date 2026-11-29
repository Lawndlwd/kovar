import { useState } from 'react'

import { Button } from '../components/Button'
import { Tag } from '../components/Tag'
import { TextButton } from '../components/TextButton'
import { TextInput } from '../components/TextInput'
import { useContacts } from '../hooks/useContacts'
import { t } from '../i18n/t'
import { IconPlus } from '../icons'

/**
 * Settings › Contacts: the people outside the studio it emails (guests, sponsors, clients). A contact
 * opens beside the list; Import takes a pasted list or a spreadsheet's CSV.
 */
export function ContactsSection({ ws, onOpen }: { ws: string; onOpen: (params: Record<string, string>) => void }) {
  const contacts = useContacts(ws)
  const [q, setQ] = useState('')
  const query = q.trim().toLowerCase()
  const shown = (contacts.data ?? []).filter(
    (c) => !query || [c.name, c.email, c.company, ...c.tags].some((v) => v.toLowerCase().includes(query)),
  )
  return (
    <section className="col g12">
      <div className="row g8 wrap">
        <TextInput
          className="contacts-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('settings.contactsSection.search')}
          aria-label={t('settings.contactsSection.search')}
        />
        <Button onClick={() => onOpen({ import: '1' })}>{t('settings.contactsSection.import')}</Button>
        <Button variant="primary" onClick={() => onOpen({ contact: 'new' })}>
          <IconPlus size={13} />
          {t('settings.contactsSection.addContact')}
        </Button>
      </div>
      {contacts.isLoading && <div className="skel" style={{ height: 120 }} />}
      {contacts.data?.length === 0 && <p className="small muted">{t('settings.contactsSection.none')}</p>}
      {shown.length > 0 && (
        <div className="set-table">
          <div className="contact-row set-row-h">
            <span>{t('settings.contactsSection.person')}</span>
            <span>{t('settings.contactsSection.company')}</span>
            <span>{t('settings.contactsSection.tags')}</span>
          </div>
          {shown.map((c) => (
            <div key={c.id} className="contact-row">
              <span className="col trunc">
                <TextButton className="contact-name" onClick={() => onOpen({ contact: c.id })}>
                  <span dir="auto">{c.name || c.email}</span>
                </TextButton>
                {c.name && <span className="small muted trunc">{c.email}</span>}
              </span>
              <span className="small trunc" dir="auto">
                {c.company}
              </span>
              <span className="row g4 wrap">
                {c.unsubscribedAt !== null && <Tag of="unsubscribed">{t('settings.contactsSection.unsubscribed')}</Tag>}
                {c.tags.map((tag) => (
                  <Tag key={tag}>{tag}</Tag>
                ))}
              </span>
            </div>
          ))}
        </div>
      )}
      {contacts.data && contacts.data.length > 0 && (
        <span className="small muted">{t('settings.contactsSection.count', { count: contacts.data.length })}</span>
      )}
    </section>
  )
}
