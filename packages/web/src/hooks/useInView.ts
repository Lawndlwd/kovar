import { useEffect, useEffectEvent, useState } from 'react'

/**
 * Whether an element is on screen (or within `rootMargin` of it). Returns a ref to put on the
 * element and the answer; `onEnter` runs each time it comes into view. `once`: stays true after the
 * first time, and stops watching (a preview that has loaded stays loaded).
 */
export function useInView<T extends Element>({
  onEnter,
  rootMargin = '0px',
  once = false,
}: { onEnter?: () => void; rootMargin?: string; once?: boolean } = {}) {
  const [el, setEl] = useState<T | null>(null)
  const [inView, setInView] = useState(false)
  const entered = useEffectEvent(() => onEnter?.())
  useEffect(() => {
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        const visible = entry?.isIntersecting ?? false
        if (visible) entered()
        if (once && visible) {
          setInView(true)
          io.disconnect()
        } else if (!once) setInView(visible)
      },
      { rootMargin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [el, rootMargin, once])
  return [setEl, inView] as const
}
