import { describe, expect, it } from 'vitest'

import { aspectRatio, errorMessage, formatDuration, initials, timecode } from './format'

describe('errorMessage', () => {
  it('reads an Error, or stringifies anything else', () => {
    expect(errorMessage(new Error('nope'))).toBe('nope')
    expect(errorMessage('plain')).toBe('plain')
  })
})

describe('formatDuration', () => {
  it.each([
    [undefined, '—'],
    [0, '—'],
    [42_000, '42s'],
    [185_000, '3m 05s'],
  ])('%s ms → %s', (ms, text) => {
    expect(formatDuration(ms)).toBe(text)
  })
})

describe('initials', () => {
  it('takes up to two initials', () => {
    expect(initials('ada king lovelace')).toBe('AK')
    expect(initials('  ')).toBe('?')
  })
})

describe('timecode', () => {
  it('says seconds as minutes and seconds', () => {
    expect(timecode(7)).toBe('0:07')
    expect(timecode(75.4)).toBe('1:15')
  })
})

describe('aspectRatio', () => {
  it('names the shape of a video', () => {
    expect(aspectRatio(1080, 1920)).toBe('9:16')
    expect(aspectRatio(1920, 1080)).toBe('16:9')
    expect(aspectRatio(1000, 1777)).toBe('1:1.78')
  })
})
