import { type ReactNode, useId } from 'react'
import { createPortal } from 'react-dom'

import { useEventListener } from '../hooks/useEventListener'
import { t } from '../i18n/t'
import { IconCross } from '../icons'
import { IconButton } from './IconButton'

/**
 * A decision that needs your words (send back, invite): a small kicker over the title, × or Esc to
 * close, the form, and its buttons at the bottom. Everything else is a side panel or a toast.
 */
export function Modal({
  kicker,
  title,
  width = 520,
  onClose,
  onSubmit,
  actions,
  children,
}: {
  kicker?: ReactNode
  title: string
  width?: number
  onClose: () => void
  /** The form's submit; left out when the body is its own form (it brings its buttons). */
  onSubmit?: () => void
  actions?: ReactNode
  children: ReactNode
}) {
  const titleId = useId()
  // Capture phase: Esc closes the modal before anything underneath (a panel) sees it.
  useEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      onClose()
    },
    { capture: true },
  )
  return createPortal(
    <div className="dialog-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="modal"
        style={{ width: `min(${width}px, 100%)` }}
        noValidate={!onSubmit}
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit?.()
        }}
      >
        <div className="modal-h">
          <span className="modal-t">
            {kicker && <span className="modal-k">{kicker}</span>}
            <h2 id={titleId}>{title}</h2>
          </span>
          <IconButton small label={t('common.closeEsc')} onClick={onClose}>
            <IconCross size={14} sw={1.5} />
          </IconButton>
        </div>
        {children}
        {actions && <div className="modal-actions">{actions}</div>}
      </form>
    </div>,
    document.body,
  )
}
