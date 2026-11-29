import { describe, expect, it } from 'vitest'

import { followRules, followStep, parkFollow, type Reach, reachStep, startFollow } from './follow'

const S = { l: 0, t: 0, r: 1600, b: 1000 }
const F = followRules(28, { w: 280, h: 170 })

/** Runs the follow for `seconds` at 60 fps with the cursor held at `p`. */
const settle = (f: ReturnType<typeof startFollow>, p: { x: number; y: number }, seconds = 1) => {
  let cur = f
  for (let i = 0; i < seconds * 60; i++) cur = followStep(cur, p, S, F, 1 / 60)
  return cur
}

describe('follow', () => {
  it('pops up to the right of the cursor and a little below it', () => {
    const f = startFollow({ x: 400, y: 300 }, S, F)
    expect(f.side).toBe(1)
    expect(f.x).toBe(400 + F.gx)
    expect(f.y).toBe(300 + F.low)
  })

  it('takes the left side when the right has no room for the bubble, and goes above near the bottom', () => {
    const f = startFollow({ x: 1500, y: 950 }, S, F)
    expect(f.side).toBe(-1)
    expect(f.high).toBe(true)
    expect(f.x).toBeLessThan(1500)
    expect(f.y).toBeLessThan(950)
  })

  it('catches up with a moved cursor without overshooting it', () => {
    let f = startFollow({ x: 400, y: 300 }, S, F)
    let most = 0
    for (let i = 0; i < 60; i++) {
      f = followStep(f, { x: 700, y: 300 }, S, F, 1 / 60)
      most = Math.max(most, f.x)
    }
    expect(f.x).toBeCloseTo(700 + F.gx, 0)
    expect(most).toBeLessThanOrEqual(700 + F.gx + 0.5)
  })

  it('keeps its side through moves, and swaps only at the screen edge', () => {
    const f = settle(startFollow({ x: 400, y: 300 }, S, F), { x: 900, y: 300 })
    expect(f.side).toBe(1)
    const edge = settle(f, { x: 1550, y: 300 })
    expect(edge.side).toBe(-1)
    expect(edge.x).toBeCloseTo(1550 - F.gx, 0)
    // Back in the middle it stays on the left: no flipping back and forth.
    expect(settle(edge, { x: 800, y: 300 }).side).toBe(-1)
  })

  it('starts from where it was parked and glides to the cursor', () => {
    const parked = parkFollow(S, F)
    const one = followStep(parked, { x: 800, y: 300 }, S, F, 1 / 60)
    // A glide, not a jump: one frame covers only a small part of the way.
    expect(Math.abs(one.x - parked.x)).toBeLessThan(Math.abs(parked.x - 800) * 0.15)
    // Parked with its bubble to the left, it keeps that side.
    expect(settle(parked, { x: 800, y: 300 }).x).toBeCloseTo(800 - F.gx, 0)
  })

  it('holds while the cursor rests on the bubble or reaches for it slowly, not on a flick past it', () => {
    const bubble = { l: 500, t: 200, r: 780, b: 370 }
    let r: Reach & { hold?: boolean } = { reach: 0, rest: 0 }
    for (let i = 0; i < 15; i++) r = reachStep(r, { x: 600, y: 300 }, { x: 0, y: 0 }, bubble, 1 / 60)
    expect(r.hold).toBe(true)
    let slow: Reach & { hold?: boolean } = { reach: 0, rest: 0 }
    for (let i = 0; i < 12; i++) slow = reachStep(slow, { x: 450, y: 300 }, { x: 150, y: 0 }, bubble, 1 / 60)
    expect(slow.hold).toBe(true)
    let fast: Reach & { hold?: boolean } = { reach: 0, rest: 0 }
    for (let i = 0; i < 12; i++) fast = reachStep(fast, { x: 450, y: 300 }, { x: 900, y: 0 }, bubble, 1 / 60)
    expect(fast.hold).toBe(false)
    expect(reachStep(r, { x: 600, y: 300 }, { x: 0, y: 0 }, null, 1 / 60).hold).toBe(false)
  })
})
