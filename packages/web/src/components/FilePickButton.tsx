import { type ReactNode, useRef } from 'react'

import type { Size, Variant } from '../helpers/buttons'
import { Button } from './Button'

/** A button that opens the system's file picker and hands over the chosen files. */
export function FilePickButton({
  onPick,
  multiple = true,
  accept,
  variant,
  size,
  children,
}: {
  onPick: (files: File[]) => void
  multiple?: boolean
  accept?: string
  variant?: Variant
  size?: Size
  children: ReactNode
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <Button {...(variant ? { variant } : {})} {...(size ? { size } : {})} onClick={() => input.current?.click()}>
        {children}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        multiple={multiple}
        {...(accept ? { accept } : {})}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          if (files.length) onPick(files)
        }}
      />
    </>
  )
}
