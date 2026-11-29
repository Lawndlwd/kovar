import { type RefObject, useEffect, useRef } from 'react'

import { globeCells, globeMode, paintCells, spherePoints, spinRate } from '../helpers/ledGlobe'
import { clamp } from '../helpers/math'
import type { VoiceView } from '../types/voice'
import { useEventListener } from './useEventListener'
import { useMediaQuery } from './useMediaQuery'

/** LED cells across the globe's canvas. */
const GRID = 28
/** How far the cursor is, px, for the globe to look all the way that way. */
const LOOK_PX = 240

/**
 * Draws kovar's LED globe (helpers/ledGlobe) into `canvasRef` every frame while `enabled`, acting out the call's `status`
 * and looking toward the mouse. Its colour is the canvas's CSS `color`, so it follows the theme. Reduced
 * motion: one still frame per status.
 */
export function useLedGlobe(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  status: VoiceView['status'],
  enabled: boolean,
) {
  const mode = globeMode(status)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const ptr = useRef<{ x: number; y: number } | null>(null)
  useEventListener('pointermove', (e) => {
    ptr.current = { x: e.clientX, y: e.clientY }
  })

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = enabled ? canvas?.getContext('2d') : null
    if (!canvas || !ctx) return
    const dpr = window.devicePixelRatio || 1
    const side = Math.round(canvas.clientWidth * dpr)
    canvas.width = side
    canvas.height = side
    const cell = side / GRID
    const dots = spherePoints(260)
    let color = getComputedStyle(canvas).color
    let colorAt = performance.now()
    let spin = 0
    let look: [number, number] = [0, 0]
    let last = performance.now()
    let raf = 0
    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      spin += spinRate(mode) * dt
      const p = ptr.current
      if (p) {
        const r = canvas.getBoundingClientRect()
        const tx = clamp((p.x - (r.left + r.width / 2)) / LOOK_PX, -1, 1)
        const ty = clamp((p.y - (r.top + r.height / 2)) / LOOK_PX, -1, 1)
        const k = 1 - Math.exp(-6 * dt)
        look = [look[0] + (tx - look[0]) * k, look[1] + (ty - look[1]) * k]
      }
      // The theme can change mid-call: pick the colour up again now and then.
      if (now - colorAt > 1000) {
        color = getComputedStyle(canvas).color
        colorAt = now
      }
      paintCells(ctx, globeCells(dots, { n: GRID, t: now / 1000, spin, mode, look }), GRID, cell, color)
      if (!reduced) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [canvasRef, enabled, mode, reduced])
}
