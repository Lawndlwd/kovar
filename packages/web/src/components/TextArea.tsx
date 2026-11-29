import { forwardRef, type TextareaHTMLAttributes, useEffect, useLayoutEffect, useRef } from 'react'

export type TextAreaProps = {
  mono?: boolean
  invalid?: boolean
  /** Grow with the content up to this many px. */
  autoGrow?: number
} & TextareaHTMLAttributes<HTMLTextAreaElement>

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { mono, invalid, autoGrow, className = '', onInput, ...rest },
  outer,
) {
  const inner = useRef<HTMLTextAreaElement | null>(null)
  const grow = () => {
    const el = inner.current
    if (!el || !autoGrow) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight + 2, autoGrow)}px`
  }
  useLayoutEffect(grow)
  // A new width rewraps the text (a phone turned, a panel resized): measure again.
  useEffect(() => {
    const el = inner.current
    if (!el || !autoGrow) return
    let width = el.clientWidth
    const seen = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      el.style.height = 'auto'
      el.style.height = `${Math.min(el.scrollHeight + 2, autoGrow)}px`
    })
    seen.observe(el)
    return () => seen.disconnect()
  }, [autoGrow])
  return (
    <textarea
      ref={(el) => {
        inner.current = el
        if (typeof outer === 'function') outer(el)
        else if (outer) outer.current = el
      }}
      className={`input textarea${mono ? ' monoin' : ''}${invalid ? ' err' : ''} ${className}`}
      aria-invalid={invalid || undefined}
      onInput={(e) => {
        grow()
        onInput?.(e)
      }}
      {...rest}
    />
  )
})
