import type { VoiceView } from '../types/voice'
import { clamp } from './math'

/**
 * kovar's little voice character, drawn the way EricTechPro/jarvis draws its JARVIS look (jarvis.js):
 * no face and no body, a globe of LED points with a lit heart, rippled by the voice. The globe is
 * worked out as cells on a small square grid (brightest write wins), then painted as LED dots.
 */

type Vec3 = [number, number, number]

/** What the globe is acting out. */
export type GlobeMode = 'idle' | 'listen' | 'think' | 'talk'

/** Brightness steps of an LED cell (0 is off). */
const LEVELS = 4
const LEVEL_ALPHA = [0, 0.26, 0.52, 0.8, 1]

/** Points spread evenly over a sphere (golden spiral). */
export function spherePoints(n: number): Vec3[] {
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n
    const r = Math.sqrt(1 - y * y)
    const a = i * 2.39996
    return [Math.cos(a) * r, y, Math.sin(a) * r]
  })
}

export function globeMode(status: VoiceView['status']): GlobeMode {
  switch (status) {
    case 'speaking':
      return 'talk'
    case 'listening':
      return 'listen'
    case 'opening':
    case 'connecting':
    case 'thinking':
      return 'think'
    case 'off':
    case 'closed':
      return 'idle'
  }
}

/** Voice level, 0–1: up while it talks or hears, a slow breath otherwise. */
export function voiceLevel(mode: GlobeMode, t: number): number {
  switch (mode) {
    case 'talk':
      return clamp(
        0.45 + 0.35 * Math.abs(Math.sin(t * 11.3)) * Math.abs(Math.sin(t * 2.9 + 1)) + 0.2 * Math.sin(t * 23),
        0,
        1,
      )
    case 'listen':
      return clamp(0.35 + 0.3 * Math.abs(Math.sin(t * 4.1)), 0, 1)
    case 'think':
      return 0.25
    case 'idle':
      return 0.12 + 0.05 * Math.sin(t * 1.4)
  }
}

/** How fast it turns, rad/s: slow at rest, faster while it thinks. */
export const spinRate = (mode: GlobeMode) => (mode === 'think' ? 1.6 : 0.32)

/** One frame: grid size `n`, time `t` (s), its turn so far, and where it looks (-1…1 each way). */
export type GlobeFrame = { n: number; t: number; spin: number; mode: GlobeMode; look: [number, number] }

/** The globe's LED cells for one frame, row by row, each 0 (off) to LEVELS. */
export function globeCells(dots: Vec3[], f: GlobeFrame): Uint8Array {
  const { n, t, mode, look } = f
  const cells = new Uint8Array(n * n)
  const put = (x: number, y: number, lv: number) => {
    const gx = Math.floor(x)
    const gy = Math.floor(y)
    if (gx < 0 || gy < 0 || gx >= n || gy >= n) return
    const i = gy * n + gx
    if (lv > (cells[i] ?? 0)) cells[i] = lv
  }
  const cx = n / 2
  const cy = n / 2
  const rad = n * 0.34
  const v = voiceLevel(mode, t)
  const yaw = f.spin + look[0] * 0.5
  const pitch = -0.42 + look[1] * 0.25
  const [cyw, syw, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)]
  const breath = 1 + 0.015 * Math.sin(t * 1.4)
  const wavy = mode === 'talk' || mode === 'listen' ? v : 0.12
  for (const [p0, p1, p2] of dots) {
    // Ripples run over the surface: the voice raises them, bulging the points outward.
    const band = Math.sin(p1 * 7 - t * (mode === 'talk' ? 9 : 3)) * 0.5 + Math.sin(Math.atan2(p2, p0) * 5 + t * 4) * 0.5
    const r = rad * breath * (1 + wavy * 0.16 * band)
    const x = p0 * cyw + p2 * syw
    const z0 = -p0 * syw + p2 * cyw
    const y = p1 * cp - z0 * sp
    const z = p1 * sp + z0 * cp
    const px = cx + x * r
    const py = cy + y * r
    // The far side: a faint half-tone.
    if (z < -0.15) {
      if (((Math.floor(px) + Math.floor(py)) & 1) === 0) put(px, py, 1)
      continue
    }
    // Lit from the top left, brighter toward the viewer and on a ripple crest.
    const lam = clamp(-x * 0.45 - y * 0.6 + z * 0.66, 0, 1)
    const lv = 1 + lam * 1.6 + Math.max(0, band) * wavy * 1.4 + (z > 0.7 ? 0.4 : 0)
    put(px, py, clamp(Math.round(lv), 1, LEVELS - 1))
  }
  // The heart: a bright core that swells with the voice and leans toward where it looks.
  const hr = Math.max(1, Math.round(rad * (0.17 + v * 0.07)))
  const hx = Math.round(cx + look[0] * rad * 0.18)
  const hy = Math.round(cy + look[1] * rad * 0.14)
  for (let y = -hr - 1; y <= hr + 1; y++) {
    for (let x = -hr - 1; x <= hr + 1; x++) {
      const d = Math.hypot(x / (hr + 0.5), y / (hr + 0.5))
      if (d > 1.35) continue
      put(hx + x, hy + y, d < 0.55 ? LEVELS : d < 1 ? LEVELS - 1 : 2)
    }
  }
  return cells
}

/** Paints the cells as LED dots of `color`, `cell` canvas pixels apart. */
export function paintCells(ctx: CanvasRenderingContext2D, cells: Uint8Array, n: number, cell: number, color: string) {
  ctx.clearRect(0, 0, n * cell, n * cell)
  ctx.fillStyle = color
  const dot = cell * 0.78
  for (let lv = 1; lv <= LEVELS; lv++) {
    ctx.globalAlpha = LEVEL_ALPHA[lv] ?? 1
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] === lv) ctx.fillRect((i % n) * cell, Math.floor(i / n) * cell, dot, dot)
    }
  }
  ctx.globalAlpha = 1
}
