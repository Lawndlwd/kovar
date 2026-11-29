import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { api } from '../api'
import { Button } from '../components/Button'
import { TextInput } from '../components/TextInput'
import { errorMessage } from '../helpers/format'
import { focusOnOpen } from '../helpers/touch'
import { wsUrl } from '../helpers/urls'
import { useDismiss } from '../hooks/useDismiss'
import { t, language } from '../i18n/t'
import { IconPlus, IconUpDown } from '../icons'
import { useShell } from './ShellContext'

/**
 * The studio card at the top of the sidebar: the workspace's initial, its name and what it is
 * ("STUDIO · 2 CHANNELS"); click to switch to another workspace or make a new one.
 */
export function WorkspaceSwitcher({ sub }: { sub: string }) {
  const { ws } = useShell()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: workspaces } = useQuery({ queryKey: ['workspaces'], queryFn: api.workspaces })
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => {
    setOpen(false)
    setCreating(false)
    setErr('')
  }, [])
  useDismiss(ref, open, close)

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        className="ws-card"
        aria-label={t('shell.workspaceSwitcher.wsSwitchWorkspace', { ws })}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="ws-card-i" aria-hidden="true">
          {ws.charAt(0).toLocaleUpperCase(language)}
        </span>
        <span className="ws-card-t">
          <span className="ws-card-n" dir="auto">
            {ws}
          </span>
          <span className="ws-card-s">{sub}</span>
        </span>
        <IconUpDown />
      </button>
      {open && (
        <div className="menu pop" style={{ top: 'calc(100% + 6px)', left: 0, right: 0 }} role="menu">
          <span className="mh">{t('shell.workspaceSwitcher.workspaces')}</span>
          {workspaces?.map((w) => (
            <button
              key={w.name}
              role="menuitem"
              className={`mi${w.name === ws ? ' on' : ''}`}
              onClick={() => {
                close()
                void navigate(wsUrl(w.name, 'overview'))
              }}
            >
              <i
                style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--sage-2)', display: 'inline-block' }}
              />
              <span className="grow">{w.name}</span>
            </button>
          ))}
          <span className="sepline" />
          {creating ? (
            <form
              className="col g6"
              style={{ padding: 'var(--sp-2)' }}
              onSubmit={async (e) => {
                e.preventDefault()
                try {
                  const created = await api.createWorkspace(name)
                  await qc.invalidateQueries({ queryKey: ['workspaces'] })
                  close()
                  setName('')
                  void navigate(wsUrl(created.name, 'overview'))
                } catch (caught) {
                  setErr(errorMessage(caught))
                }
              }}
            >
              <TextInput
                mono
                compact
                autoFocus={focusOnOpen}
                placeholder={t('shell.workspaceSwitcher.workspaceName')}
                aria-label={t('shell.workspaceSwitcher.newWorkspaceName')}
                value={name}
                invalid={!!err}
                onChange={(e) => setName(e.target.value)}
              />
              {err && <span className="help err">{err}</span>}
              <Button variant="primary" size="sm" type="submit" disabled={!name.trim()}>
                {t('shell.workspaceSwitcher.create')}
              </Button>
            </form>
          ) : (
            <button className="mi" role="menuitem" onClick={() => setCreating(true)}>
              <IconPlus />
              {t('shell.workspaceSwitcher.newWorkspace')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
