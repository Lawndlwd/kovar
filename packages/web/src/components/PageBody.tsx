import type { HTMLAttributes, ReactNode } from 'react'

/**
 * What a page shows under its bar. By default it scrolls; with `columns` it lays PageColumns side by
 * side, each scrolling on its own (the bar never moves either way). Other props go on its element
 * (a drop zone's handlers).
 */
export function PageBody({
  children,
  columns = false,
  className = '',
  ...rest
}: {
  children: ReactNode
  columns?: boolean
  className?: string
} & Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'children'>) {
  return (
    <div className={`page-body l-fill ${columns ? 'page-cols' : 'l-scroll'} ${className}`.trim()} {...rest}>
      {children}
    </div>
  )
}
