import { describe, expect, it } from 'vitest'

import { readFeatures } from './features'

describe('readFeatures', () => {
  it("takes the server's features", () => {
    const sent = { ai: false, voice: false, platforms: ['twitch'], checkpoints: [12] }
    expect(readFeatures(sent)).toEqual(sent)
  })

  it('keeps everything on when nothing (or something broken) came', () => {
    expect(readFeatures(undefined).ai).toBe(true)
    expect(readFeatures({ ai: 'no' }).ai).toBe(true)
    expect(readFeatures({ ai: false, voice: false, platforms: [], checkpoints: [] }).checkpoints).toEqual([24, 72, 168])
  })
})
