import type { ReactNode } from 'react'

/** One column of a PageBody with `columns`: the full height, scrolling on its own (a list, a menu, a panel). */
export function PageColumn({
  children,
  as: Tag = 'div',
  label,
  className = '',
}: {
  children: ReactNode
  as?: 'div' | 'nav' | 'section' | 'aside'
  label?: string
  className?: string
}) {
  return (
    <Tag className={`page-col l-scroll ${className}`.trim()} aria-label={label}>
      {children}
    </Tag>
  )
}
