import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { Checkbox } from '../components/Checkbox'
import { useConfirm, useToast } from '../components/Dialog'
import { Field } from '../components/Field'
import { IconButton } from '../components/IconButton'
import { Select } from '../components/Select'
import { TextInput } from '../components/TextInput'
import { useContacts } from '../hooks/useContacts'
import { useEmails } from '../hooks/useEmails'
import { usePanelEscape } from '../hooks/usePanelEscape'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import { IconCross } from '../icons'
import type { EmailTemplate } from '../types/outreach'

const ALL = '*'

/**
 * Sending a template beside Settings › Emails: pick contacts (by tag, or one by one), an optional
 * link for {{link}}, then send after a last check. Each email is written for its contact and carries
 * an unsubscribe link; unsubscribed contacts can't be picked.
 */
export function EmailSendPanel({
  ws,
  template,
  onClose,
}: {
  ws: string
  template: EmailTemplate
  onClose: () => void
}) {
  const contacts = (useContacts(ws).data ?? []).filter((c) => c.unsubscribedAt === null)
  const emails = useEmails(ws).data
  const { busy, run } = useStudioWrite(ws)
  const toast = useToast()
  const confirm = useConfirm()
  const [tag, setTag] = useState(ALL)
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [link, setLink] = useState('')
  const tags = [...new Set(contacts.flatMap((c) => c.tags))].toSorted()
  const query = q.trim().toLowerCase()
  const shown = contacts.filter(
    (c) =>
      (tag === ALL || c.tags.includes(tag)) &&
      (!query || [c.name, c.email, c.company].some((v) => v.toLowerCase().includes(query))),
  )
  const allShown = shown.length > 0 && shown.every((c) => picked.has(c.id))
  const left = emails?.left ?? 0
  const linkOk = !link.trim() || /^https?:\/\/\S+$/.test(link.trim())
  const tooMany = picked.size > left

  const toggle = (id: string, on: boolean) =>
    setPicked((p) => {
      const next = new Set(p)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  const toggleShown = (on: boolean) =>
    setPicked((p) => {
      const next = new Set(p)
      for (const c of shown)
        if (on) next.add(c.id)
        else next.delete(c.id)
      return next
    })

  const send = async () => {
    const yes = await confirm({
      title: t('settings.emailSendPanel.confirmTitle', { name: template.name, count: picked.size }),
      body: t('settings.emailSendPanel.confirmBody'),
      confirmLabel: t('settings.emailSendPanel.sendN', { count: picked.size }),
    })
    if (!yes) return
    const batch = await run(() => api.sendEmails(ws, template.id, [...picked], link.trim() || undefined))
    if (!batch) return
    toast(t('settings.emailSendPanel.sending', { count: batch.filter((s) => s.status === 'queued').length }))
    onClose()
  }
  usePanelEscape(onClose)

  return (
    <aside className="panel card-panel" aria-label={t('settings.emailSendPanel.title', { name: template.name })}>
      <div className="panel-h">
        <span className="mono muted trunc">{t('settings.emailSendPanel.title', { name: template.name })}</span>
        <span className="grow" />
        <IconButton small label={t('common.closeEsc')} onClick={onClose}>
          <IconCross size={14} sw={1.5} />
        </IconButton>
      </div>
      <div className="panel-body col g16">
        <Field
          label={t('settings.emailSendPanel.link')}
          help={t('settings.emailSendPanel.linkHelp')}
          error={linkOk ? undefined : t('settings.emailSendPanel.linkBad')}
        >
          <TextInput type="url" value={link} onChange={(e) => setLink(e.target.value)} />
        </Field>
        <div className="col g8">
          <span className="flabel">{t('settings.emailSendPanel.to')}</span>
          <div className="row g8">
            <TextInput
              compact
              className="grow"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('settings.emailSendPanel.search')}
              aria-label={t('settings.emailSendPanel.search')}
            />
            {tags.length > 0 && (
              <Select
                compact
                value={tag}
                ariaLabel={t('settings.emailSendPanel.tag')}
                style={{ flex: '0 0 auto', width: 160 }}
                options={[
                  { value: ALL, label: t('settings.emailSendPanel.everyone') },
                  ...tags.map((x) => ({ value: x, label: x })),
                ]}
                onChange={setTag}
              />
            )}
          </div>
          {contacts.length === 0 ? (
            <p className="small muted">{t('settings.emailSendPanel.noContacts')}</p>
          ) : (
            <div className="email-pick col">
              <span className="row g8 email-pick-row">
                <Checkbox checked={allShown} onChange={toggleShown} label={t('settings.emailSendPanel.allShown')} />
                <span className="small muted">{t('settings.emailSendPanel.allShownN', { count: shown.length })}</span>
              </span>
              {shown.map((c) => (
                <span key={c.id} className="row g8 email-pick-row">
                  <Checkbox checked={picked.has(c.id)} onChange={(on) => toggle(c.id, on)} label={c.name || c.email} />
                  <span className="col trunc">
                    <span className="small trunc" dir="auto">
                      {c.name || c.email}
                    </span>
                    {c.name && <span className="small muted trunc">{c.email}</span>}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
        <span className={`small ${emails?.configured && tooMany ? 'danger-t' : 'muted'}`}>
          {emails?.configured
            ? t('settings.emailSendPanel.count', { count: picked.size, left })
            : t('settings.emailSendPanel.picked', { count: picked.size })}
        </span>
        <Button
          variant="primary"
          className="self-start"
          busy={busy}
          disabled={picked.size === 0 || tooMany || !linkOk || !emails?.configured}
          onClick={() => void send()}
        >
          {t('settings.emailSendPanel.sendN', { count: picked.size })}
        </Button>
        {emails && !emails.configured && <span className="small muted">{t('settings.emailsSection.notSetUp')}</span>}
      </div>
    </aside>
  )
}
