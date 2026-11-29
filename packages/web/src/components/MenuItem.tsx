import type { ReactNode } from 'react'

/** One choice in a menu (a Popover with role="menu"); `on` marks the current one. */
export function MenuItem({
  on = false,
  onClick,
  children,
}: {
  on?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button type="button" role="menuitem" className={`mi${on ? ' on' : ''}`} onClick={onClick}>
      {children}
    </button>
  )
}
