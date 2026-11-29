import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { api } from '../api'
import { AiWorking } from '../components/AiWorking'
import { Button } from '../components/Button'
import { useToast } from '../components/Dialog'
import { Field } from '../components/Field'
import { IconButton } from '../components/IconButton'
import { TextArea } from '../components/TextArea'
import { TextInput } from '../components/TextInput'
import { FEATURES } from '../helpers/features'
import { errorMessage } from '../helpers/format'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useDeleteEmailTemplate } from '../hooks/useDeleteEmailTemplate'
import { usePanelEscape } from '../hooks/usePanelEscape'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { language, t } from '../i18n/t'
import { IconCross, IconTrash } from '../icons'
import type { EmailTemplate } from '../types/outreach'
import { CONTACT_PLACEHOLDERS } from './contactPlaceholders'

/** What the draft is about, in turns, while the AI writes it. */
const DRAFT_STEPS = [
  t('settings.emailTemplatePanel.draftStep1'),
  t('settings.emailTemplatePanel.draftStep2'),
  t('settings.emailTemplatePanel.draftStep3'),
  t('settings.emailTemplatePanel.draftStep4'),
  t('settings.emailTemplatePanel.draftStep5'),
]

/** The app's language by its English name ("Arabic"), for the AI to write in. */
const LANGUAGE_NAME = new Intl.DisplayNames(['en'], { type: 'language' }).of(language) ?? language

/**
 * One email template beside Settings › Emails: its name, subject and body with {{placeholders}}, a
 * preview for a sample contact made by the server as it would go out, and, with the AI on, a draft
 * written from what you describe (yours to edit before saving; the AI never sends anything).
 */
export function EmailTemplatePanel({
  ws,
  template,
  onClose,
  onSend,
}: {
  ws: string
  /** Undefined: a new template. */
  template: EmailTemplate | undefined
  onClose: () => void
  onSend: (templateId: string) => void
}) {
  const { busy, run } = useStudioWrite(ws)
  const toast = useToast()
  const [name, setName] = useState(template?.name ?? '')
  const [subject, setSubject] = useState(template?.subject ?? '')
  const [body, setBody] = useState(template?.body ?? '')
  const [brief, setBrief] = useState('')
  const [drafting, setDrafting] = useState(false)
  const changed = !template || name !== template.name || subject !== template.subject || body !== template.body
  const ready = !!name.trim() && !!subject.trim() && !!body.trim()
  // Two strings, not one object: a new object every render would never settle.
  const shownSubject = useDebouncedValue(subject, 300)
  const shownBody = useDebouncedValue(body, 300)
  const preview = useQuery({
    queryKey: ['studio', ws, 'emailPreview', shownSubject, shownBody],
    queryFn: () => api.previewEmailTemplate(ws, shownSubject, shownBody),
    enabled: !!shownSubject.trim() && !!shownBody.trim(),
    placeholderData: (prev) => prev,
  })

  const save = async () => {
    const input = { name, subject, body }
    const saved = await run(() =>
      template ? api.updateEmailTemplate(ws, template.id, input) : api.addEmailTemplate(ws, input),
    )
    if (!saved) return
    toast(t('settings.emailTemplatePanel.saved'))
    if (!template) onClose()
  }
  const deleteTemplate = useDeleteEmailTemplate(ws)
  const remove = async () => {
    if (template && (await deleteTemplate(template))) onClose()
  }
  const draft = async () => {
    setDrafting(true)
    try {
      const d = await api.draftEmailTemplate(ws, {
        brief,
        language: LANGUAGE_NAME,
        ...(body.trim() ? { subject, body } : {}),
      })
      setSubject(d.subject)
      setBody(d.body)
      if (!name.trim()) setName(brief.trim().slice(0, 60))
    } catch (err) {
      toast(errorMessage(err), 'bad')
    } finally {
      setDrafting(false)
    }
  }
  usePanelEscape(onClose, { onSubmit: () => changed && ready && void save() })

  return (
    <aside className="panel card-panel" aria-label={t('settings.emailTemplatePanel.label')}>
      <div className="panel-h">
        <span className="mono muted trunc">
          {template ? t('settings.emailTemplatePanel.label') : t('settings.emailTemplatePanel.newTemplate')}
        </span>
        <span className="grow" />
        {template && (
          <IconButton small label={t('settings.emailTemplatePanel.delete')} onClick={() => void remove()}>
            <IconTrash size={14} />
          </IconButton>
        )}
        <IconButton small label={t('common.closeEsc')} onClick={onClose}>
          <IconCross size={14} sw={1.5} />
        </IconButton>
      </div>
      <div className="panel-body col g16">
        {FEATURES.ai && (
          <div className="email-draft col g8">
            <Field label={t('settings.emailTemplatePanel.writeWithAi')} help={t('settings.emailTemplatePanel.aiHelp')}>
              <TextArea
                dir="auto"
                rows={2}
                autoGrow={160}
                value={brief}
                placeholder={t('settings.emailTemplatePanel.briefExample')}
                onChange={(e) => setBrief(e.target.value)}
              />
            </Field>
            {drafting ? (
              <AiWorking steps={DRAFT_STEPS} />
            ) : (
              <Button size="sm" className="self-start" disabled={!brief.trim()} onClick={() => void draft()}>
                {body.trim() ? t('settings.emailTemplatePanel.improve') : t('settings.emailTemplatePanel.draft')}
              </Button>
            )}
          </div>
        )}
        <Field label={t('settings.emailTemplatePanel.name')} help={t('settings.emailTemplatePanel.nameHelp')}>
          <TextInput dir="auto" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t('settings.emailTemplatePanel.subject')} className={drafting ? 'ai-writing' : ''}>
          <TextInput dir="auto" value={subject} onChange={(e) => setSubject(e.target.value)} />
        </Field>
        <Field
          label={t('settings.emailTemplatePanel.body')}
          help={t('settings.emailTemplatePanel.bodyHelp')}
          className={drafting ? 'ai-writing' : ''}
        >
          <TextArea dir="auto" autoGrow={420} rows={10} value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>
        <div className="col g4">
          <span className="flabel">{t('settings.emailTemplatePanel.placeholders')}</span>
          {CONTACT_PLACEHOLDERS.map((p) => (
            <span key={p.key} className="small">
              <code className="ph-code">{`{{${p.key}}}`}</code> <span className="muted">{p.means}</span>
            </span>
          ))}
        </div>
        <div className="row g8 wrap">
          <Button size="sm" variant="primary" busy={busy} disabled={!changed || !ready} onClick={() => void save()}>
            {t('common.save')}
          </Button>
          {template && (
            <Button size="sm" disabled={changed} onClick={() => onSend(template.id)}>
              {t('settings.emailTemplatePanel.send')}
            </Button>
          )}
          {template && (
            <Button size="sm" variant="danger" onClick={() => void remove()}>
              {t('settings.emailTemplatePanel.delete')}
            </Button>
          )}
        </div>
        {preview.data && (
          <div className="col g8">
            <span className="flabel">{t('settings.emailTemplatePanel.preview')}</span>
            <span className="small" dir="auto">
              <span className="muted">{t('settings.emailTemplatePanel.subjectColon')}</span> {preview.data.subject}
            </span>
            <iframe
              className="mail-preview"
              title={t('settings.emailTemplatePanel.preview')}
              sandbox=""
              srcDoc={preview.data.html}
            />
          </div>
        )}
        {preview.error && <span className="help err">{errorMessage(preview.error)}</span>}
      </div>
    </aside>
  )
}
