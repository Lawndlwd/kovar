import { describe, expect, it } from 'vitest'

import { type GlobeMode, globeCells, globeMode, spherePoints, voiceLevel } from './ledGlobe'

/** Its average voice level over a few seconds. */
const avg = (m: GlobeMode) => Array.from({ length: 100 }, (_, i) => voiceLevel(m, i / 30)).reduce((a, b) => a + b) / 100

describe('ledGlobe', () => {
  it('spreads its points over the unit sphere', () => {
    const dots = spherePoints(260)
    expect(dots).toHaveLength(260)
    for (const [x, y, z] of dots) expect(Math.hypot(x, y, z)).toBeCloseTo(1, 6)
  })

  it('acts out the call: talking ripples harder than idling', () => {
    expect(globeMode('speaking')).toBe('talk')
    expect(globeMode('connecting')).toBe('think')
    expect(globeMode('closed')).toBe('idle')
    expect(avg('talk')).toBeGreaterThan(avg('idle') * 2)
  })

  it('lights a bright heart in the middle and its dots around it, all on the grid', () => {
    const n = 28
    const cells = globeCells(spherePoints(260), { n, t: 1, spin: 0, mode: 'idle', look: [0, 0] })
    expect(cells).toHaveLength(n * n)
    expect(cells[(n / 2) * n + n / 2]).toBe(4)
    expect(cells[0]).toBe(0)
    expect(cells.filter((c) => c > 0).length).toBeGreaterThan(100)
  })

  it('leans its heart toward where it looks', () => {
    const n = 28
    const right = globeCells(spherePoints(260), { n, t: 1, spin: 0, mode: 'idle', look: [1, 0] })
    const brightCols = [...right.keys()].filter((i) => right[i] === 4).map((i) => i % n)
    const mid = brightCols.reduce((a, b) => a + b) / brightCols.length
    expect(mid).toBeGreaterThan(n / 2)
  })
})
