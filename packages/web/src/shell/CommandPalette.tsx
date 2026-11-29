import { type ReactNode, useRef, useState } from 'react'

import { FEATURES } from '../helpers/features'
import { highlight, matchesAll, queryWords } from '../helpers/textMatch'
import { fileKind } from '../helpers/upload'
import { wsUrl } from '../helpers/urls'
import { useLibrary } from '../hooks/useLibrary'
import { usePieces } from '../hooks/usePieces'
import { useScrollActiveIntoView } from '../hooks/useScrollActiveIntoView'
import { useStudio } from '../hooks/useStudio'
import { t, language } from '../i18n/t'
import { IconClock, IconGrid, IconPlus, IconSearch, IconSpark, IconSplit } from '../icons'
import type { WorkspaceData } from '../types/workspace'
import { useShell } from './ShellContext'

type Item = {
  id: string
  group: 'Pieces' | 'Library' | 'Pages' | 'Jobs' | 'Commands'
  icon: ReactNode
  text: ReactNode
  meta?: ReactNode
  kbd?: string
  /** Where it leads, when it's a place (lets ⌥↵ open it beside). */
  to?: string
  run: () => void
}

/** Each group's heading. */
const GROUP_LABEL: Record<Item['group'], string> = {
  Pieces: t('common.pieces'),
  Library: t('shell.commandPalette.library'),
  Pages: t('shell.commandPalette.pages'),
  Jobs: t('common.jobs'),
  Commands: t('shell.commandPalette.commands'),
}

/** The studio's places, for jumping to them by name. */
const PAGES: Array<[string, string]> = [
  [t('shell.helpers.studio.dashboard'), 'studio/dashboard'],
  [t('shell.helpers.studio.inbox'), 'studio/inbox'],
  [t('common.pieces'), 'studio/pieces'],
  [t('shell.helpers.studio.calendar'), 'studio/calendar'],
  [t('shell.helpers.studio.sprints'), 'studio/sprints'],
  [t('shell.helpers.studio.library'), 'studio/library'],
  [t('shell.helpers.studio.settings'), 'studio/settings'],
  ...(FEATURES.ai
    ? ([
        [t('common.memory'), 'memory'],
        [t('common.jobs'), 'jobs'],
      ] as Array<[string, string]>)
    : []),
  [t('common.settings'), 'settings'],
]

export function CommandPalette({ data, onClose }: { data: WorkspaceData; onClose: () => void }) {
  const shell = useShell()
  const { ws } = shell
  const studio = useStudio(ws).data
  const pieces = usePieces(ws, !!studio).data ?? []
  const [q, setQ] = useState('')
  const library = useLibrary(ws, !!studio && q.trim() !== '').data
  const [sel, setSel] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const go = (to: string) => () => {
    onClose()
    shell.open(to)
  }
  const place = (to: string) => ({ to, run: go(to) })
  const items = (() => {
    const query = q.trim()
    const words = queryWords(query)
    const m = (s: string) => !words.length || matchesAll(s, words)
    const hl = (s: string) => highlight(s, words)
    const out: Item[] = []
    if (words.length)
      for (const p of pieces
        .filter((x) => !x.dropped && m(`${x.key} ${x.title} ${x.numberLabel ?? ''}`))
        .slice(0, 20)) {
        const stage = studio?.stages.find((s) => s.id === p.stageId)
        out.push({
          id: `piece:${p.id}`,
          group: 'Pieces',
          icon: <span className="pal-key">{p.numberLabel ?? p.key}</span>,
          text: hl(p.title),
          meta: <span className="pal-meta">{stage?.name.toLocaleUpperCase(language) ?? ''}</span>,
          ...place(wsUrl(ws, `studio/pieces/${encodeURIComponent(p.id)}`)),
        })
      }
    if (words.length)
      for (const f of (library?.files ?? []).filter((x) => m(x.name)).slice(0, 6)) {
        const folder = library?.folders.find((x) => x.id === f.folderId)
        out.push({
          id: `file:${f.id}`,
          group: 'Library',
          icon: <span className="pal-key">{fileKind(f.mime).toLocaleUpperCase(language)}</span>,
          text: hl(f.name),
          meta: <span className="pal-meta">{folder?.name.toLocaleUpperCase(language) ?? ''}</span>,
          ...place(wsUrl(ws, `studio/library?file=${encodeURIComponent(f.id)}`)),
        })
      }
    for (const [label, path] of PAGES) {
      if (!words.length || !m(label)) continue
      out.push({
        id: `page:${path}`,
        group: 'Pages',
        icon: <IconGrid size={14} />,
        text: hl(label),
        ...place(wsUrl(ws, path)),
      })
    }
    for (const j of data.jobs) {
      if (!words.length || !m(j.name)) continue
      out.push({
        id: `job:${j.name}`,
        group: 'Jobs',
        icon: <IconClock size={14} />,
        text: hl(j.name),
        meta: <span className="mono-s muted">{j.job?.schedule ?? j.job?.at ?? ''}</span>,
        ...place(wsUrl(ws, 'jobs')),
      })
    }
    if (FEATURES.ai)
      out.push({
        id: 'ask',
        group: 'Commands',
        icon: <IconSpark size={14} />,
        text: query ? t('shell.commandPalette.askAiQuery', { query }) : t('shell.commandPalette.askAi'),
        kbd: '⌘↵',
        run: () => {
          onClose()
          if (query) navigator.clipboard.writeText(query).catch(() => {})
          if (shell.dock === 'rail') shell.toggleDock()
        },
      })
    if (studio)
      out.push({
        id: 'new-piece',
        group: 'Commands',
        icon: <IconPlus />,
        text: t('shell.commandPalette.newPiece'),
        ...place(wsUrl(ws, 'studio/pieces?new=1')),
      })
    if (FEATURES.ai)
      out.push({
        id: 'schedule',
        group: 'Commands',
        icon: <IconPlus />,
        text: t('shell.commandPalette.scheduleAnAiJob'),
        ...place(wsUrl(ws, 'jobs')),
      })
    if (FEATURES.ai)
      out.push({
        id: 'split',
        group: 'Commands',
        icon: <IconSplit />,
        text: t('shell.commandPalette.toggleSplitChat'),
        kbd: '⌘J',
        run: () => {
          onClose()
          shell.toggleDock()
        },
      })
    return out.slice(0, 60)
  })()

  useScrollActiveIntoView(listRef, sel)

  const groups: Array<Item['group']> = ['Pieces', 'Library', 'Pages', 'Jobs', 'Commands']
  let idx = -1

  return (
    <div
      className="palette-wrap"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={t('shell.commandPalette.commandPalette')} className="palette">
        <div
          className="row g10"
          style={{ height: 56, padding: '0 var(--sp-4)', borderBottom: '1px dashed var(--line)', flexShrink: 0 }}
        >
          <IconSearch size={16} />
          <input
            aria-label={t('shell.commandPalette.searchOrCommand')}
            autoFocus
            value={q}
            placeholder={t('shell.commandPalette.searchPiecesPagesJobs')}
            onChange={(e) => {
              setQ(e.target.value)
              setSel(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setSel((s) => Math.min(items.length - 1, s + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setSel((s) => Math.max(0, s - 1))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                const it = items[sel]
                if (e.metaKey || e.ctrlKey) items.find((i) => i.id === 'ask')?.run()
                else if (e.altKey && it?.to) {
                  onClose()
                  shell.openBeside(it.to)
                } else it?.run()
              }
            }}
          />
          <span className="kbd">{t('shell.commandPalette.esc')}</span>
        </div>
        <div
          ref={listRef}
          className="menu"
          style={{ border: 0, borderRadius: 0, padding: 'var(--sp-2)' }}
          role="listbox"
        >
          {groups.map((g) => {
            const list = items.filter((i) => i.group === g)
            if (!list.length) return null
            return (
              <div key={g} className="col" style={{ gap: 'var(--sp-1)' }}>
                <span className="mh">{GROUP_LABEL[g]}</span>
                {list.map((it) => {
                  idx++
                  const i = idx
                  const on = i === sel
                  return (
                    <button
                      key={it.id}
                      role="option"
                      aria-selected={on}
                      className={`mi${on ? ' on' : ''}`}
                      onMouseMove={() => setSel(i)}
                      onClick={it.run}
                    >
                      {it.icon}
                      <span className="grow trunc" style={{ textAlign: 'start' }}>
                        {it.text}
                      </span>
                      {it.meta}
                      {on ? <span className="kbd">↵</span> : it.kbd && <span className="kbd">{it.kbd}</span>}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
        <div
          className="row g16 mono-s muted"
          style={{ padding: 'var(--sp-3) var(--sp-4)', borderTop: '1px dashed var(--line)', flexShrink: 0 }}
        >
          <span>{t('shell.commandPalette.move')}</span>
          <span>{t('shell.commandPalette.open')}</span>
          <span>{t('shell.commandPalette.openBeside')}</span>
          <span>{t('shell.commandPalette.askAi2')}</span>
        </div>
      </div>
    </div>
  )
}
