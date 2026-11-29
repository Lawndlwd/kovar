import { clamp } from './math'

/**
 * Following the cursor, the way EricTechPro/jarvis's sidekick does it (agent.js): it pops up beside the
 * cursor, keeps one side of it until that side runs out of screen, sits a little lower (or higher near
 * the bottom), and gets to its spot through a stiff, critically damped spring that rounds off sudden
 * flicks without wobbling. Reaching for its bubble holds it still, so the bubble can be clicked.
 */

export type Point = { x: number; y: number }
export type Box = { l: number; t: number; r: number; b: number }

/** Where the follower is: its centre (x, y) and speed, the offset it keeps from the cursor, which side. */
export type Follow = {
  side: 1 | -1
  high: boolean
  on: boolean
  ox: number
  oy: number
  x: number
  y: number
  vx: number
  vy: number
}

/** Distances the follow keeps, worked out from the body's radius and its bubble's size. */
export type FollowRules = { gx: number; room: number; low: number; highY: number; bot: number; pad: number }

/** Stiffness of the follow spring, 1/s. */
const FOLLOW_W = 90
/** How fast the offset swings to a new side, s. */
const SIDE_EASE = 0.07

export function followRules(radius: number, bubble: { w: number; h: number }): FollowRules {
  return {
    gx: radius + 22,
    // A side needs room for the body and the bubble beyond it.
    room: radius * 1.6 + bubble.w,
    low: radius * 0.45,
    highY: -radius * 0.9,
    bot: radius * 1.5 + bubble.h,
    pad: radius * 0.6,
  }
}

const target = (f: Pick<Follow, 'side' | 'high'>, F: FollowRules) => ({ x: f.side * F.gx, y: f.high ? F.highY : F.low })

/** Popping up beside the cursor: to its right and a little below, else its left; above it near the bottom. */
export function startFollow(p: Point, S: Box, F: FollowRules): Follow {
  const side = p.x + F.gx > S.r - F.room ? -1 : 1
  const high = p.y + F.low > S.b - F.bot
  const o = target({ side, high }, F)
  const x = clamp(p.x + o.x, S.l + F.pad, S.r - F.pad)
  const y = clamp(p.y + o.y, S.t + F.pad, S.b - F.pad)
  return { side, high, on: true, ox: o.x, oy: o.y, x, y, vx: 0, vy: 0 }
}

/** Before the cursor is known: parked in the bottom-right corner, its bubble to the left, above. */
export function parkFollow(S: Box, F: FollowRules): Follow {
  const x = S.r - F.pad * 2 - 24
  const y = S.b - F.pad * 2 - 24
  return { side: -1, high: true, on: false, ox: 0, oy: 0, x, y, vx: 0, vy: 0 }
}

/** One frame of following the cursor at `p`, `dt` seconds after the last. */
export function followStep(f: Follow, p: Point, S: Box, F: FollowRules, dt: number): Follow {
  // Starting again (after a pause, or from where it was parked): from where it is now, on the side it had.
  const cur = f.on ? f : { ...f, on: true, ox: f.x - p.x, oy: f.y - p.y, vx: 0, vy: 0 }
  // The side stays put until that side runs out of screen, so fast moves never flip it back and forth.
  let side = cur.side
  if (side > 0 && p.x + F.gx > S.r - F.room) side = -1
  else if (side < 0 && p.x - F.gx < S.l + F.room) side = 1
  let high = cur.high
  if (!high && p.y + F.low > S.b - F.bot) high = true
  else if (high && p.y + F.low < S.b - F.bot - 40) high = false
  const t = target({ side, high }, F)
  const k = 1 - Math.exp(-dt / SIDE_EASE)
  const ox = cur.ox + (t.x - cur.ox) * k
  const oy = cur.oy + (t.y - cur.oy) * k
  const gx = clamp(p.x + ox, S.l + F.pad, S.r - F.pad)
  const gy = clamp(p.y + oy, S.t + F.pad, S.b - F.pad)
  // The exact critically damped step, so it's stable at any frame time.
  const e = Math.exp(-FOLLOW_W * dt)
  const sx = cur.x - gx
  const tvx = (cur.vx + FOLLOW_W * sx) * dt
  const sy = cur.y - gy
  const tvy = (cur.vy + FOLLOW_W * sy) * dt
  return {
    side,
    high,
    on: true,
    ox,
    oy,
    x: gx + (sx + tvx) * e,
    y: gy + (sy + tvy) * e,
    vx: (cur.vx - FOLLOW_W * tvx) * e,
    vy: (cur.vy - FOLLOW_W * tvy) * e,
  }
}

/** How long the cursor has been reaching for the bubble, and resting on it. */
export type Reach = { reach: number; rest: number }

/**
 * Whether the cursor is going for the bubble: a slow, steady move towards it for a moment, or resting
 * on it (not just passing over it after a fast flick). `v` is the cursor's speed, px/s.
 */
export function reachStep(r: Reach, p: Point, v: Point, bubble: Box | null, dt: number): Reach & { hold: boolean } {
  if (!bubble) return { reach: 0, rest: 0, hold: false }
  const nx = clamp(p.x, bubble.l, bubble.r) - p.x
  const ny = clamp(p.y, bubble.t, bubble.b) - p.y
  const dz = Math.hypot(nx, ny)
  const speed = Math.hypot(v.x, v.y)
  const toward = dz > 0 ? (v.x * nx + v.y * ny) / dz : 0
  const reach = dz < 100 && toward > 40 && speed < 320 ? r.reach + dt : Math.max(0, r.reach - dt * 2)
  const rest = dz === 0 && speed < 200 ? r.rest + dt : 0
  return { reach, rest, hold: reach > 0.15 || rest > 0.2 }
}
