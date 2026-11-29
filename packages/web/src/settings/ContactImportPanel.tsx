import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { useToast } from '../components/Dialog'
import { Field } from '../components/Field'
import { IconButton } from '../components/IconButton'
import { TextArea } from '../components/TextArea'
import { parseContacts } from '../helpers/contactsImport'
import { focusOnOpen } from '../helpers/touch'
import { usePanelEscape } from '../hooks/usePanelEscape'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import { IconCross } from '../icons'

/** Import beside Settings › Contacts: a pasted list, or a spreadsheet's CSV with a header row. */
export function ContactImportPanel({ ws, onClose }: { ws: string; onClose: () => void }) {
  const { busy, run } = useStudioWrite(ws)
  const toast = useToast()
  const [text, setText] = useState('')
  const found = parseContacts(text)

  const importAll = async () => {
    const r = await run(() => api.importContacts(ws, found))
    if (!r) return
    toast(t('settings.contactImportPanel.done', { added: r.added, skipped: r.skipped }))
    onClose()
  }
  usePanelEscape(onClose)

  return (
    <aside className="panel card-panel" aria-label={t('settings.contactImportPanel.title')}>
      <div className="panel-h">
        <span className="mono muted trunc">{t('settings.contactImportPanel.title')}</span>
        <span className="grow" />
        <IconButton small label={t('common.closeEsc')} onClick={onClose}>
          <IconCross size={14} sw={1.5} />
        </IconButton>
      </div>
      <div className="panel-body col g16">
        <Field label={t('settings.contactImportPanel.paste')} help={t('settings.contactImportPanel.help')}>
          <TextArea
            mono
            rows={12}
            autoGrow={480}
            autoFocus={focusOnOpen}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        <span className="small muted">{t('settings.contactImportPanel.found', { count: found.length })}</span>
        <Button
          size="sm"
          variant="primary"
          className="self-start"
          busy={busy}
          disabled={found.length === 0}
          onClick={() => void importAll()}
        >
          {t('settings.contactImportPanel.importN', { count: found.length })}
        </Button>
      </div>
    </aside>
  )
}
