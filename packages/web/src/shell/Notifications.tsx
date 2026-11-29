import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router'

import { StatusBadge } from '../components/StatusBadge'
import { ago } from '../helpers/dates'
import { wsUrl } from '../helpers/urls'
import { useDismiss } from '../hooks/useDismiss'
import { usePref } from '../hooks/usePref'
import { t } from '../i18n/t'
import { IconBell } from '../icons'
import type { WorkspaceData } from '../types/workspace'
import { useShell } from './ShellContext'

/** Bell = recent AI runs; unread = failures since you last opened it. */
export function Notifications({ data }: { data: WorkspaceData }) {
  const { ws } = useShell()
  const [seen, setSeen] = usePref<string>(`kovar:seenRuns:${ws}`, '0')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)
  const unread = data.runs.filter(
    (r) => r.run.status !== 'ok' && r.run.status !== 'skipped' && r.time.getTime() > Number(seen),
  ).length
  const items = data.runs.slice(0, 6)

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        className="ibtn"
        style={{ position: 'relative' }}
        aria-label={
          unread ? t('shell.notifications.notificationsUnread', { unread }) : t('shell.notifications.notifications')
        }
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o)
          setSeen(String(Date.now()))
        }}
      >
        <IconBell />
        {unread > 0 && <span className="dot-n">{unread}</span>}
      </button>
      {open && (
        <div className="menu pop" style={{ top: 42, insetInlineEnd: 0, width: 360 }}>
          <span className="mh">{t('shell.notifications.aiRuns')}</span>
          {!items.length && (
            <span className="small muted" style={{ padding: 'var(--sp-2) var(--sp-3)' }}>
              {t('shell.notifications.noRunsYet')}
            </span>
          )}
          {items.map((r) => (
            <Link key={`${r.job}-${r.run.ts}`} to={wsUrl(ws, 'jobs')} className="mi" onClick={close}>
              <StatusBadge state={r.run.status} />
              <span className="grow trunc small">{r.title}</span>
              <span className="mono-s muted">{ago(r.time)}</span>
            </Link>
          ))}
          <span className="sepline" />
          <Link to={wsUrl(ws, 'jobs')} className="mi link" onClick={close}>
            {t('shell.notifications.allRuns')}
          </Link>
        </div>
      )}
    </div>
  )
}
