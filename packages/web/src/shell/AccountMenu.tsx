import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router'

import { api } from '../api'
import { initials } from '../helpers/format'
import { wsUrl } from '../helpers/urls'
import { useDismiss } from '../hooks/useDismiss'
import { t } from '../i18n/t'
import type { Theme } from '../types/shell'
import { useShell } from './ShellContext'

const THEME_LABEL = {
  system: t('shell.accountMenu.theme.system'),
  light: t('shell.accountMenu.theme.light'),
  dark: t('shell.accountMenu.theme.dark'),
}

export function AccountMenu({ name, theme, setTheme }: { name?: string; theme: Theme; setTheme: (t: Theme) => void }) {
  const { ws } = useShell()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)
  const toggle = () => setOpen((o) => !o)
  const label = name && name !== 'Me' ? name : t('shell.accountMenu.me')

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        className="av av-l av-me"
        aria-label={t('shell.accountMenu.accountLabel', { label })}
        aria-expanded={open}
        onClick={toggle}
      >
        {initials(label)}
      </button>
      {open && (
        <div className="menu pop" style={{ top: 42, insetInlineEnd: 0 }} role="menu">
          <span className="mh">{t('common.theme')}</span>
          {(['system', 'light', 'dark'] as const).map((item) => (
            <button
              key={item}
              role="menuitemradio"
              aria-checked={theme === item}
              className={`mi${theme === item ? ' on' : ''}`}
              onClick={() => setTheme(item)}
            >
              <span className="grow" style={{ textTransform: 'capitalize' }}>
                {THEME_LABEL[item]}
              </span>
            </button>
          ))}
          <span className="sepline" />
          <Link to={wsUrl(ws, 'settings/general')} className="mi" onClick={close}>
            {t('common.settings')}
          </Link>
          <span className="sepline" />
          <button
            role="menuitem"
            className="mi"
            onClick={() =>
              void api.logout().finally(() => {
                window.location.assign('/login')
              })
            }
          >
            {t('shell.accountMenu.signOut')}
          </button>
        </div>
      )}
    </div>
  )
}
