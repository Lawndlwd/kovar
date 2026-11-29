import { describe, expect, it } from 'vitest'

import { fractionAt, keySeek, nextRate, rateLabel } from './video'

describe('video helpers', () => {
  it('turn a pointer into a place on the track, kept inside it', () => {
    expect(fractionAt(150, 100, 200)).toBe(0.25)
    expect(fractionAt(50, 100, 200)).toBe(0)
    expect(fractionAt(400, 100, 200)).toBe(1)
    expect(fractionAt(10, 0, 0)).toBe(0)
  })

  it('step through the speeds and back to normal', () => {
    expect([1, 1.5, 2, 0.5].map(nextRate)).toEqual([1.5, 2, 0.5, 1])
    expect(nextRate(3)).toBe(1)
    expect(rateLabel(1.5)).toBe('1.5×')
  })

  it('move the playhead with keys, within the video', () => {
    expect(keySeek('ArrowRight', false, 10, 43)).toBe(11)
    expect(keySeek('ArrowLeft', true, 3, 43)).toBe(0)
    expect(keySeek('End', false, 3, 43)).toBe(43)
    expect(keySeek('Home', false, 3, 43)).toBe(0)
    expect(keySeek('a', false, 3, 43)).toBeNull()
  })
})
