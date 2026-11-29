import type { ReactNode } from 'react'

import { tagTone } from '../helpers/tags'

/**
 * A tag (a series, a format, a channel, a label): coloured by its text, so the same tag has the same
 * colour all over the app. `of` picks the colour when the words shown differ from what it stands for
 * (a series shown by its name, coloured by its key).
 */
export function Tag({
  children,
  of,
  className = '',
  dir,
}: {
  children: ReactNode
  of?: string
  className?: string
  dir?: 'auto' | 'ltr' | 'rtl'
}) {
  const key = of ?? (typeof children === 'string' ? children : '')
  return (
    <span className={`ctag t${tagTone(key)} ${className}`} dir={dir}>
      {children}
    </span>
  )
}
