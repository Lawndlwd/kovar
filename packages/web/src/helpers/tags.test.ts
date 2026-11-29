import { describe, expect, it } from 'vitest'

import { TAG_TONES, tagTone } from './tags'

describe('tagTone', () => {
  it('gives the same text the same colour, whatever its case or spaces', () => {
    expect(tagTone('TALLY')).toBe(tagTone('tally'))
    expect(tagTone(' Video ')).toBe(tagTone('VIDEO'))
  })

  it('stays within the palette and spreads different words over it', () => {
    const words = ['video', 'carousel', 'audio', 'text', 'english', 'arabic', 'tally', 'bix', 'pt', 'arpod', 'pod']
    const tones = words.map(tagTone)
    for (const t of tones) expect(t >= 0 && t < TAG_TONES).toBe(true)
    expect(new Set(tones).size).toBeGreaterThan(3)
  })
})
