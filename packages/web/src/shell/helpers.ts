import { clamp } from '../helpers/math'
import { basename } from '../helpers/paths'
import { wsUrl } from '../helpers/urls'
import { t } from '../i18n/t'
import type { DockMode, ViewContext } from '../types/shell'

const STUDIO_LABELS: Partial<Record<string, string>> = {
  inbox: t('shell.helpers.studio.inbox'),
  dashboard: t('shell.helpers.studio.dashboard'),
  settings: t('shell.helpers.studio.settings'),
  library: t('shell.helpers.studio.library'),
  calendar: t('shell.helpers.studio.calendar'),
  sprints: t('shell.helpers.studio.sprints'),
}

const TAB_SECTIONS = new Set(['studio', 'chat'])

/** Whether the phone tab bar has its own tab for this address (otherwise it lives under "More"). */
export const isTabPath = (ws: string, pathname: string) =>
  TAB_SECTIONS.has(pathname.slice(wsUrl(ws).length + 1).split('/')[0] ?? '')

export function viewOf(ws: string, pathname: string): ViewContext | null {
  const rest = pathname.slice(wsUrl(ws).length + 1)
  const [section, ...tail] = rest.split('/')
  const sub = tail.map(decodeURIComponent).join('/')
  switch (section) {
    case 'studio':
      return { kind: 'studio', label: STUDIO_LABELS[tail[0] ?? ''] ?? t('common.pieces') }
    case 'jobs':
      return { kind: 'jobs', label: t('common.jobs') }
    case 'opencode':
      return { kind: 'opencode', label: sub ? basename(sub) : t('shell.helpers.opencode') }
    case 'memory':
      return { kind: 'memory', label: t('common.memory') }
    case 'settings':
      return { kind: 'settings', label: t('common.settings') }
    case undefined:
    default:
      return null
  }
}

const MIN_PANE_PX = 280

/**
 * Move `deltaPx` of width from side `index + 1` to side `index` (negative = the other way), in a
 * row `widthPx` wide. Neither side goes below MIN_PANE_PX; the other sides don't change.
 */
export function shiftSizes(start: number[], index: number, deltaPx: number, widthPx: number): number[] {
  const total = start.reduce((a, b) => a + b, 0)
  if (!(widthPx > 0) || !total) return start
  const pxPerUnit = widthPx / total
  const here = start[index] ?? 0
  const pair = here + (start[index + 1] ?? 0)
  const min = Math.min(MIN_PANE_PX / pxPerUnit, pair / 2)
  const a = clamp(here + deltaPx / pxPerUnit, min, pair - min)
  const next = [...start]
  next[index] = a
  next[index + 1] = pair - a
  return next
}

/** Drag handle between Main and the split dock (30–60% of the app width). */
export const clampDockPct = (p: number) => clamp(p, 0.3, 0.6)

/** Whether the sidebar shows as icons: "1" when its own setting says so; and beside the chat, its own. */
export type SideIcons = '0' | '1'

/**
 * The sidebar as icons or in full. With the chat beside the page it follows `besideChat` (icons
 * unless you widened it there); otherwise your own `collapsed` choice. Opening or closing the chat
 * never changes either choice, so the sidebar comes back as you left it.
 */
export const sideAsIcons = (dock: DockMode, collapsed: SideIcons, besideChat: SideIcons) =>
  dock === 'split' ? besideChat === '1' : collapsed === '1'
