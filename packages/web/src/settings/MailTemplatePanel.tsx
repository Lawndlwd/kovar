import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { useConfirm, useToast } from '../components/Dialog'
import { Field } from '../components/Field'
import { IconButton } from '../components/IconButton'
import { TextArea } from '../components/TextArea'
import { TextInput } from '../components/TextInput'
import { errorMessage } from '../helpers/format'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useMail } from '../hooks/useMail'
import { usePanelEscape } from '../hooks/usePanelEscape'
import { t } from '../i18n/t'
import { IconCross } from '../icons'
import type { MailTemplateView } from '../types/mail'

/**
 * One email's words, beside Settings › Mail: its subject and body with {{placeholders}}, and a
 * preview with sample values, made by the server exactly as the email would go out. Save keeps your
 * words; "Use kovar's words" goes back to the original.
 */
export function MailTemplatePanel({ template, onClose }: { template: MailTemplateView; onClose: () => void }) {
  const mail = useMail()
  const toast = useToast()
  const confirm = useConfirm()
  const [subject, setSubject] = useState(template.subject)
  const [body, setBody] = useState(template.body)
  const changed = subject !== template.subject || body !== template.body
  // Two strings, not one object: a new object every render would never settle.
  const shownSubject = useDebouncedValue(subject, 300)
  const shownBody = useDebouncedValue(body, 300)
  const preview = useQuery({
    queryKey: ['mail', 'preview', template.kind, shownSubject, shownBody],
    queryFn: () => api.previewMail(template.kind, shownSubject, shownBody),
    placeholderData: (prev) => prev,
  })

  const save = async () => {
    try {
      await mail.saveTemplate.mutateAsync({ kind: template.kind, subject, body })
      toast(t('settings.mailTemplatePanel.templateSaved'))
    } catch (err) {
      toast(errorMessage(err), 'bad')
    }
  }
  const reset = async () => {
    const ok = await confirm({
      title: t('settings.mailTemplatePanel.useKovarSWords'),
      body: t('settings.mailTemplatePanel.yourVersionOfThis'),
      confirmLabel: t('settings.mailTemplatePanel.useKovarSWords2'),
    })
    if (!ok) return
    await mail.resetTemplate.mutateAsync(template.kind)
    onClose()
  }
  usePanelEscape(onClose, { onSubmit: () => changed && void save() })

  return (
    <aside
      className="panel card-panel"
      aria-label={t('settings.mailTemplatePanel.emailLabel', { label: template.label })}
    >
      <div className="panel-h">
        <span className="mono muted trunc">{t('settings.mailTemplatePanel.mailLabel', { label: template.label })}</span>
        <span className="grow" />
        <IconButton small label={t('common.closeEsc')} onClick={onClose}>
          <IconCross size={14} sw={1.5} />
        </IconButton>
      </div>
      <div className="panel-body col g16">
        <Field label={t('settings.mailTemplatePanel.subject')}>
          <TextInput value={subject} onChange={(e) => setSubject(e.target.value)} />
        </Field>
        <Field label={t('settings.mailTemplatePanel.body')} help={t('settings.mailTemplatePanel.aBlankLineStarts')}>
          <TextArea mono autoGrow={420} rows={10} value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>
        <div className="col g4">
          <span className="flabel">{t('settings.mailTemplatePanel.placeholders')}</span>
          {template.placeholders.map((p) => (
            <span key={p.key} className="small">
              <code className="ph-code">{`{{${p.key}}}`}</code> <span className="muted">{p.means}</span>
            </span>
          ))}
        </div>
        <div className="row g8 wrap">
          <Button
            size="sm"
            variant="primary"
            busy={mail.saveTemplate.isPending}
            disabled={!changed}
            onClick={() => void save()}
          >
            {t('common.save')}
          </Button>
          {template.custom && (
            <Button size="sm" onClick={() => void reset()}>
              {t('settings.mailTemplatePanel.useKovarSWords2')}
            </Button>
          )}
        </div>
        <div className="col g8">
          <span className="flabel">{t('settings.mailTemplatePanel.previewSampleValues')}</span>
          {preview.error ? (
            <span className="help err">{errorMessage(preview.error)}</span>
          ) : (
            preview.data && (
              <>
                <span className="small">
                  <span className="muted">{t('settings.mailTemplatePanel.subject2')}</span> {preview.data.subject}
                </span>
                <iframe
                  className="mail-preview"
                  title={t('settings.mailTemplatePanel.labelPreview', { label: template.label })}
                  sandbox=""
                  srcDoc={preview.data.html}
                />
              </>
            )
          )}
        </div>
      </div>
    </aside>
  )
}
