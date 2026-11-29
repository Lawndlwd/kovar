import type { RefObject } from 'react'

import { onLayerAbove } from '../helpers/dom'
import { useEventListener } from './useEventListener'

/**
 * Close a popover on outside click or Escape. Clicks inside `also` (e.g. its trigger) don't count,
 * nor clicks in a layer opened on top of it (a select's list inside a filter menu); Esc closes that
 * top layer first.
 */
export function useDismiss(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  close: () => void,
  also?: RefObject<HTMLElement | null>,
) {
  useEventListener(
    'mousedown',
    (e) => {
      const t = e.target
      if (t instanceof Node && (ref.current?.contains(t) || also?.current?.contains(t))) return
      if (t instanceof Node && ref.current && onLayerAbove(ref.current, t)) return
      close()
    },
    { target: document, enabled: open },
  )
  useEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || (ref.current && onLayerAbove(ref.current))) return
      e.stopPropagation()
      close()
    },
    { target: document, capture: true, enabled: open },
  )
}
