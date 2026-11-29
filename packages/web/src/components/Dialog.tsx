import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { t } from '../i18n/t'
import { IconAlert, IconCheck, IconCross, IconInfo } from '../icons'
import { ConfirmDialog } from './ConfirmDialog'
import { IconButton } from './IconButton'

// Confirm dialog + toasts, replacing window.confirm/alert. One provider at the app root.

export type ConfirmOptions = {
  title: string
  body?: ReactNode
  confirmLabel?: string
  destructive?: boolean
  /** Ask the user to type this exact text before confirming (big destructive actions). */
  typeToConfirm?: string
  /** A short fact under the body, in mono ("NOT POSTED ANYWHERE · NO NUMBER GIVEN YET"). */
  detail?: string
}

type Toast = {
  id: number
  text: ReactNode
  tone: 'ok' | 'bad' | 'quiet'
}

type Ctx = {
  confirm: (o: ConfirmOptions) => Promise<boolean>
  toast: (text: ReactNode, tone?: Toast['tone']) => void
}

const DialogContext = createContext<Ctx | null>(null)

/** How long a toast stays (errors stay until dismissed). */
const TOAST_MS = 5000

const TOAST_GLYPH: Record<Toast['tone'], ReactNode> = {
  ok: <IconCheck size={11} />,
  bad: <IconAlert size={12} />,
  quiet: <IconInfo size={12} />,
}

export function useConfirm() {
  const c = useContext(DialogContext)
  if (!c) throw new Error('useConfirm outside DialogProvider')
  return c.confirm
}

export function useToast() {
  const c = useContext(DialogContext)
  if (!c) throw new Error('useToast outside DialogProvider')
  return c.toast
}

export function DialogProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const seq = useRef(0)

  const confirm = useCallback(
    (o: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setReq({ ...o, resolve })
      }),
    [],
  )
  // One at a time, as the design has it: a new toast replaces the old. Errors stay until dismissed.
  const toast = useCallback((text: ReactNode, tone: Toast['tone'] = 'ok') => {
    const id = ++seq.current
    setToasts([{ id, text, tone }])
    if (tone !== 'bad') window.setTimeout(() => setToasts((item) => item.filter((x) => x.id !== id)), TOAST_MS)
  }, [])
  const ctx = useMemo(() => ({ confirm, toast }), [confirm, toast])

  return (
    <DialogContext.Provider value={ctx}>
      {children}
      {req && (
        <ConfirmDialog
          {...req}
          onClose={(v) => {
            req.resolve(v)
            setReq(null)
          }}
        />
      )}
      {toasts.length > 0 &&
        createPortal(
          <div className="toasts" role="status" aria-live="polite">
            {toasts.map((item) => (
              <div key={item.id} className={`toast${item.tone === 'ok' ? '' : ` ${item.tone}`}`}>
                <span className="toast-dot" aria-hidden="true">
                  {TOAST_GLYPH[item.tone]}
                </span>
                <span className="toast-text">{item.text}</span>
                <IconButton
                  small
                  label={t('components.dialog.dismiss')}
                  style={{ color: 'inherit' }}
                  onClick={() => setToasts((x) => x.filter((y) => y.id !== item.id))}
                >
                  <IconCross size={12} sw={1.6} />
                </IconButton>
              </div>
            ))}
          </div>,
          document.body,
        )}
    </DialogContext.Provider>
  )
}
