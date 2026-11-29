import { type RefObject, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'

import { moveTo } from '../helpers/dom'
import {
  type Box,
  type Follow,
  followRules,
  followStep,
  parkFollow,
  reachStep,
  type Reach,
  startFollow,
} from '../helpers/follow'
import { useEventListener } from './useEventListener'

type Pointer = { x: number; y: number; vx: number; vy: number; at: number }

/** The cursor counts as still once it hasn't moved for this long, ms. */
const STILL_MS = 60

const viewport = (): Box => ({ l: 0, t: 0, r: window.innerWidth, b: window.innerHeight })
const boxOf = (r: DOMRect): Box => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })

/**
 * Moves `body` (its top-left is the body's centre) beside the mouse every frame, the sidekick way
 * (helpers/follow), and holds it while the mouse goes for `bubble`. Returns which side of the cursor it
 * keeps and whether it sits above it, for laying the bubble out. Not `enabled`: nothing moves (the
 * cursor is still watched, so the body pops up right beside it when it shows).
 */
export function useCursorFollow(
  body: RefObject<HTMLElement | null>,
  bubble: RefObject<HTMLElement | null>,
  size: { radius: number; w: number; h: number },
  enabled: boolean,
) {
  const ptr = useRef<Pointer | null>(null)
  const [place, setPlace] = useState<{ side: 1 | -1; high: boolean }>({ side: -1, high: true })

  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const p = ptr.current
    const dt = p ? Math.max(1, e.timeStamp - p.at) / 1000 : 1
    // Smoothed, so one jittery event doesn't read as a flick.
    const vx = p ? p.vx + ((e.clientX - p.x) / dt - p.vx) * 0.35 : 0
    const vy = p ? p.vy + ((e.clientY - p.y) / dt - p.vy) * 0.35 : 0
    ptr.current = { x: e.clientX, y: e.clientY, vx, vy, at: e.timeStamp }
  }
  useEventListener('pointermove', onPointer)
  useEventListener('pointerdown', onPointer)

  const placed = useEffectEvent((side: 1 | -1, high: boolean) =>
    setPlace((p) => (p.side === side && p.high === high ? p : { side, high })),
  )

  const { radius, w, h } = size
  // A layout effect: the body is in place before the first paint, not in the corner for a frame.
  useLayoutEffect(() => {
    const el = body.current
    if (!enabled || !el) return
    const F = followRules(radius, { w, h })
    const first = ptr.current
    let f: Follow = first ? startFollow(first, viewport(), F) : parkFollow(viewport(), F)
    let reach: Reach = { reach: 0, rest: 0 }
    let last = performance.now()
    let raf = 0
    const put = () => moveTo(el, f.x, f.y)
    put()
    // oxlint-disable-next-line react/set-state-in-effect -- the bubble's side depends on where the body lands, known only once it's placed
    placed(f.side, f.high)
    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const p = ptr.current
      if (p) {
        // Read the bubble before moving anything, so the frame doesn't lay the page out twice.
        const b = bubble.current ? boxOf(bubble.current.getBoundingClientRect()) : null
        const still = now - p.at > STILL_MS
        const r = reachStep(reach, p, still ? { x: 0, y: 0 } : { x: p.vx, y: p.vy }, b, dt)
        reach = r
        f = r.hold ? { ...f, on: false } : followStep(f, p, viewport(), F, dt)
      }
      put()
      placed(f.side, f.high)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [enabled, body, bubble, radius, w, h])

  return place
}
