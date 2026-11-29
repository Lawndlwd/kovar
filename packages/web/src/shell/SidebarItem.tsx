import type { ReactNode } from 'react'
import { NavLink } from 'react-router'

/**
 * One line of the sidebar: its icon (from icons.tsx), its name and a count. `bad` with `pill`: the count is a red
 * pill (the Inbox); `plain`: a saved view, indented and quiet; `end`: active only on exactly its page.
 */
export function SidebarItem({
  to,
  icon,
  label,
  count,
  bad,
  pill,
  plain,
  end,
  on,
  tour,
}: {
  to: string
  icon?: ReactNode
  label: string
  count?: number | string
  bad?: boolean
  pill?: boolean
  plain?: boolean
  end?: boolean
  /** Whether it shows as the current page, when the address alone doesn't say (Settings beside its own shortcuts). */
  on?: boolean
  /** The "Get started" guide's spotlight target. */
  tour?: string
}) {
  return (
    <NavLink
      to={to}
      end={end ?? plain}
      className={({ isActive }) => `${plain ? 'nav-view' : ''}${(on ?? isActive) && !plain ? ' on' : ''}`.trim()}
      aria-label={label}
      data-tour={tour}
    >
      {icon}
      <span className="lbl">{label}</span>
      {count !== undefined && <span className={`c${bad ? ' bad' : ''}${pill ? ' pill-c' : ''}`}>{count}</span>}
    </NavLink>
  )
}
