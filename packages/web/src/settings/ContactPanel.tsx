import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { useConfirm, useToast } from '../components/Dialog'
import { Field } from '../components/Field'
import { IconButton } from '../components/IconButton'
import { TagInput } from '../components/TagInput'
import { TextArea } from '../components/TextArea'
import { TextInput } from '../components/TextInput'
import { relativeDayTime } from '../helpers/dates'
import { focusOnOpen } from '../helpers/touch'
import { usePanelEscape } from '../hooks/usePanelEscape'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import { IconCross } from '../icons'
import type { Contact } from '../types/outreach'

/** One contact beside Settings › Contacts: a new one, or one to change or remove. */
export function ContactPanel({
  ws,
  contact,
  tags,
  onClose,
}: {
  ws: string
  /** Undefined: a new contact. */
  contact: Contact | undefined
  /** Tags the studio already uses, suggested. */
  tags: string[]
  onClose: () => void
}) {
  const { busy, run } = useStudioWrite(ws)
  const toast = useToast()
  const confirm = useConfirm()
  const [email, setEmail] = useState(contact?.email ?? '')
  const [name, setName] = useState(contact?.name ?? '')
  const [company, setCompany] = useState(contact?.company ?? '')
  const [tagList, setTagList] = useState(contact?.tags ?? [])
  const [note, setNote] = useState(contact?.note ?? '')

  const save = async () => {
    const fields = { name, company, tags: tagList, note }
    const ok = await run(() =>
      contact ? api.updateContact(ws, contact.id, fields) : api.addContact(ws, { email, ...fields }),
    )
    if (!ok) return
    toast(t('settings.contactPanel.saved'))
    onClose()
  }
  const remove = async () => {
    if (!contact) return
    const yes = await confirm({
      title: t('settings.contactPanel.removeTitle', { who: contact.name || contact.email }),
      body: t('settings.contactPanel.removeBody'),
      confirmLabel: t('settings.contactPanel.remove'),
      destructive: true,
    })
    if (!yes) return
    if ((await run(() => api.deleteContact(ws, contact.id))) === undefined) return
    onClose()
  }
  usePanelEscape(onClose, { onSubmit: () => void save() })

  return (
    <aside className="panel card-panel" aria-label={t('settings.contactPanel.label')}>
      <div className="panel-h">
        <span className="mono muted trunc">
          {contact ? t('settings.contactPanel.label') : t('settings.contactPanel.newContact')}
        </span>
        <span className="grow" />
        <IconButton small label={t('common.closeEsc')} onClick={onClose}>
          <IconCross size={14} sw={1.5} />
        </IconButton>
      </div>
      <div className="panel-body col g16">
        <Field label={t('settings.contactPanel.email')}>
          <TextInput
            type="email"
            value={email}
            disabled={!!contact}
            autoFocus={focusOnOpen && !contact}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        {contact?.unsubscribedAt != null && (
          <p className="small danger-t">
            {t('settings.contactPanel.unsubscribedOn', { when: relativeDayTime(new Date(contact.unsubscribedAt)) })}
          </p>
        )}
        <Field label={t('settings.contactPanel.name')}>
          <TextInput dir="auto" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t('settings.contactPanel.company')}>
          <TextInput dir="auto" value={company} onChange={(e) => setCompany(e.target.value)} />
        </Field>
        <div className="col g4">
          <span className="flabel">{t('settings.contactPanel.tags')}</span>
          <TagInput
            values={tagList}
            onChange={setTagList}
            suggestions={tags}
            ariaLabel={t('settings.contactPanel.tags')}
          />
        </div>
        <Field label={t('settings.contactPanel.note')}>
          <TextArea dir="auto" rows={3} autoGrow={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="row g8 wrap">
          <Button size="sm" variant="primary" busy={busy} disabled={!email.trim()} onClick={() => void save()}>
            {t('common.save')}
          </Button>
          {contact && (
            <Button size="sm" variant="danger" onClick={() => void remove()}>
              {t('settings.contactPanel.remove')}
            </Button>
          )}
        </div>
      </div>
    </aside>
  )
}
