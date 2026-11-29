import { useState } from 'react'
import { useLocation } from 'react-router'

import { FEATURES } from '../helpers/features'
import { builtInViews, filterParams, readSavedViews } from '../helpers/pieceViews'
import { isFailedRun } from '../helpers/runs'
import { canDo } from '../helpers/studio'
import { wsUrl } from '../helpers/urls'
import { useInbox } from '../hooks/useInbox'
import { usePieces } from '../hooks/usePieces'
import { usePref } from '../hooks/usePref'
import { useStudio } from '../hooks/useStudio'
import { t } from '../i18n/t'
import {
  IconAgents,
  IconCalendar,
  IconChannels,
  IconChat,
  IconDashboard,
  IconFormats,
  IconInbox,
  IconLibrary,
  IconMemory,
  IconPieces,
  IconRuns,
  IconSettings,
  IconSprint,
  IconStudio,
} from '../icons'
import type { WorkspaceData } from '../types/workspace'
import { SidebarItem } from './SidebarItem'
import { WorkspaceSwitcher } from './WorkspaceSwitcher'

/** The address of the Pieces page showing a view's filter. */
function viewUrl(ws: string, filter: Parameters<typeof filterParams>[0]): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(filterParams(filter))) if (v !== null) q.set(k, v)
  const s = q.toString()
  return `${wsUrl(ws, 'studio/pieces')}${s ? `?${s}` : ''}`
}

/**
 * The studio's navigation, as the design draws it: the studio card (switch workspace), what waits
 * for you and the work (Inbox, Dashboard, Pieces, Calendar, Sprints, Library), your saved views, the
 * AI (Chat, Runs, Memory, Skills), then Channels, Formats and Settings. A workspace that isn't a
 * studio yet offers to start one.
 */
export function Sidebar({
  ws,
  data,
  icons,
  drawer,
  onNavigate,
}: {
  ws: string
  data: WorkspaceData
  icons: boolean
  drawer: boolean
  onNavigate: () => void
}) {
  const [tip, setTip] = useState<{ label: string; x: number; y: number } | null>(null)
  const studio = useStudio(ws).data
  const inbox = useInbox(ws, !!studio).data ?? []
  const pieces = usePieces(ws, !!studio).data ?? []
  const [savedJson] = usePref<string>(`kovar:views:${ws}`, '[]')
  const failed = data.jobs.filter((j) => isFailedRun(j.lastRun?.status)).length
  const views = studio
    ? [...builtInViews(studio, pieces).filter((v) => v.id !== 'all'), ...readSavedViews(savedJson)]
    : []
  const configure = studio ? canDo(studio.me.role, 'configure') : false
  const { pathname } = useLocation()
  // Channels and Formats are shortcuts into Settings: there, they light up instead of it.
  const settingsAt = wsUrl(ws, 'settings')
  const settingsOn =
    (pathname === settingsAt || pathname.startsWith(`${settingsAt}/`)) &&
    !(studio && configure && [`${settingsAt}/channels`, `${settingsAt}/series`].includes(pathname))
  const n = studio?.channels.length ?? 0

  // The rail's names: a label beside the icon you point at or reach with Tab, drawn outside the
  // sidebar so its scrolling middle never clips it.
  const rail = icons && !drawer
  const showTip = (target: EventTarget) => {
    const a = rail && target instanceof Element ? target.closest('a[aria-label]') : null
    if (!a) return setTip(null)
    const r = a.getBoundingClientRect()
    setTip({ label: a.getAttribute('aria-label') ?? '', x: r.right + 12, y: r.top + r.height / 2 })
  }
  return (
    <aside
      className={`side${rail ? ' icons' : ''}${drawer ? ' drawer' : ''}`}
      aria-label={t('shell.sidebar.workspaceNavigation')}
      onClick={(e) => {
        if (e.target instanceof HTMLElement && e.target.closest('a')) onNavigate()
      }}
      onMouseOver={(e) => showTip(e.target)}
      onFocus={(e) => showTip(e.target)}
      onMouseLeave={() => setTip(null)}
      onBlur={() => setTip(null)}
    >
      {rail && tip && (
        <span className="rail-tip" style={{ left: tip.x, top: tip.y }} aria-hidden="true">
          {tip.label}
        </span>
      )}
      <WorkspaceSwitcher
        sub={studio ? t('shell.sidebar.studioChannels', { count: n }) : t('shell.sidebar.workspace')}
      />
      <div className="side-mid">
        {studio ? (
          <nav className="nav" aria-label={t('common.studio')}>
            <SidebarItem
              to={wsUrl(ws, 'studio/inbox')}
              icon={<IconInbox />}
              label={t('shell.sidebar.inbox')}
              count={inbox.length || undefined}
              bad={inbox.length > 0}
              pill
            />
            <SidebarItem
              to={wsUrl(ws, 'studio/dashboard')}
              icon={<IconDashboard />}
              label={t('shell.sidebar.dashboard')}
            />
            <SidebarItem
              to={wsUrl(ws, 'studio/pieces')}
              icon={<IconPieces />}
              label={t('common.pieces')}
              count={pieces.filter((p) => !p.dropped).length || undefined}
            />
            <SidebarItem
              to={wsUrl(ws, 'studio/calendar')}
              icon={<IconCalendar />}
              label={t('shell.sidebar.calendar')}
            />
            <SidebarItem to={wsUrl(ws, 'studio/sprints')} icon={<IconSprint />} label={t('shell.sidebar.sprints')} />
            <SidebarItem to={wsUrl(ws, 'studio/library')} icon={<IconLibrary />} label={t('shell.sidebar.library')} />
          </nav>
        ) : (
          studio === null && (
            <nav className="nav" aria-label={t('common.studio')}>
              <SidebarItem to={wsUrl(ws, 'studio')} icon={<IconStudio />} label={t('shell.sidebar.startAStudio')} />
            </nav>
          )
        )}
        {views.length > 0 && (
          <nav className="nav nav-views" aria-label={t('shell.sidebar.views')}>
            <span className="nav-h">{t('shell.sidebar.views2')}</span>
            {views.map((v) => (
              <SidebarItem key={v.id} to={viewUrl(ws, v.filter)} label={v.name} plain />
            ))}
          </nav>
        )}
        {FEATURES.ai && (
          <nav className="nav" aria-label={t('common.ai')}>
            <span className="nav-h">{t('common.ai')}</span>
            <SidebarItem to={wsUrl(ws, 'chat')} icon={<IconChat />} label={t('shell.sidebar.chat')} />
            <SidebarItem
              to={wsUrl(ws, 'jobs')}
              icon={<IconRuns />}
              label={t('shell.sidebar.runs')}
              count={failed ? t('shell.sidebar.failed', { failed }) : data.jobs.length || undefined}
              bad={failed > 0}
            />
            <SidebarItem to={wsUrl(ws, 'memory')} icon={<IconMemory />} label={t('common.memory')} />
            <SidebarItem to={wsUrl(ws, 'opencode')} icon={<IconAgents />} label={t('shell.sidebar.skillsAgents')} />
          </nav>
        )}
      </div>
      <div className="side-foot">
        <nav className="nav" aria-label={t('common.settings')}>
          {studio && configure && (
            <>
              <SidebarItem
                to={wsUrl(ws, 'settings/channels')}
                icon={<IconChannels />}
                label={t('shell.sidebar.channels')}
              />
              <SidebarItem
                to={wsUrl(ws, 'settings/series')}
                icon={<IconFormats />}
                label={t('shell.sidebar.formats')}
              />
            </>
          )}
          <SidebarItem
            to={wsUrl(ws, 'settings')}
            icon={<IconSettings />}
            label={t('common.settings')}
            on={settingsOn}
          />
        </nav>
      </div>
    </aside>
  )
}
