import type { ReactNode } from 'react'

/**
 * Every page's frame, the one layout all pages share: its `bar` (a PageBar) at the top, which stays,
 * then its body (a PageBody), which scrolls, or whose columns do. A side `panel` (a new piece, a
 * memory, a template) opens beside it; `over` floats above it (a selection bar). On a phone the
 * page scrolls as one.
 */
export function Page({
  bar,
  children,
  panel,
  over,
  className = '',
}: {
  bar: ReactNode
  children: ReactNode
  panel?: ReactNode
  over?: ReactNode
  className?: string
}) {
  return (
    <div className={`board-view${panel ? ' with-panel' : ''}`}>
      <div className={`board-scroll l-screen ${className}`.trim()}>
        {bar}
        {children}
      </div>
      {over}
      {panel}
    </div>
  )
}
