import { useState } from 'react'
import { createPortal } from 'react-dom'

import { useEventListener } from '../hooks/useEventListener'
import { t, language } from '../i18n/t'
import { Button } from './Button'
import type { ConfirmOptions } from './Dialog'
import { Field } from './Field'
import { TextInput } from './TextInput'

/**
 * The design's confirm modal: a title, what will happen, an optional fact line ("NOT POSTED ANYWHERE"),
 * then Cancel (focused when it destroys something) and the action.
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel = t('components.confirmDialog.confirm'),
  destructive,
  typeToConfirm,
  detail,
  onClose,
}: ConfirmOptions & { onClose: (v: boolean) => void }) {
  const [typed, setTyped] = useState('')
  const ok = !typeToConfirm || typed.trim() === typeToConfirm
  // Capture phase: Esc closes the dialog before anything underneath (a panel) sees it.
  useEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose(false)
      }
    },
    { capture: true },
  )

  return createPortal(
    <div className="dialog-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose(false)}>
      <form
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dlg-t"
        className="dialog"
        onSubmit={(e) => {
          e.preventDefault()
          if (ok) onClose(true)
        }}
      >
        <h2 id="dlg-t" className="dialog-h">
          {title}
        </h2>
        {body && <div className="dialog-body">{body}</div>}
        {detail && <span className="dialog-detail">{detail}</span>}
        {typeToConfirm && (
          <Field label={t('components.confirmDialog.typeTypetoconfirmToConfirm', { typeToConfirm })}>
            <TextInput autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} />
          </Field>
        )}
        <div className="dialog-actions">
          <Button className="dialog-cancel" autoFocus={!typeToConfirm && destructive} onClick={() => onClose(false)}>
            {t('components.confirmDialog.cancel')}
          </Button>
          <Button
            autoFocus={!typeToConfirm && !destructive}
            type="submit"
            variant={destructive ? 'destroy' : 'primary'}
            disabled={!ok}
          >
            {confirmLabel.toLocaleUpperCase(language)}
          </Button>
        </div>
      </form>
    </div>,
    document.body,
  )
}
