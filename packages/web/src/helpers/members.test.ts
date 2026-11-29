import { describe, expect, it } from 'vitest'

import { agentGlyph, passkeysLabel, seenLabel } from './members'

describe('seenLabel', () => {
  const now = new Date(2026, 10, 29, 12, 0)
  it('says never for someone never here', () => expect(seenLabel(null, now)).toBe('Never'))
  it('says now for the last few minutes', () => expect(seenLabel(now.getTime() - 120_000, now)).toBe('Now'))
  it('counts minutes, hours, then days', () => {
    expect(seenLabel(now.getTime() - 12 * 60_000, now)).toBe('12 min ago')
    expect(seenLabel(now.getTime() - 3 * 3_600_000, now)).toBe('3 h ago')
    expect(seenLabel(now.getTime() - 2 * 86_400_000, now)).toBe('2 d ago')
  })
})

describe('passkeysLabel', () => {
  it('counts and names them', () => expect(passkeysLabel(['Mac', 'phone'])).toBe('2 · Mac, phone'))
  it('counts unnamed ones', () => expect(passkeysLabel([''])).toBe('1'))
  it('says none', () => expect(passkeysLabel([])).toBe('None'))
})

describe('agentGlyph', () => {
  it('takes the first letters of the first two words', () => expect(agentGlyph('Claude Code · Mac')).toBe('CC'))
  it('takes two letters of a single word', () => expect(agentGlyph('script')).toBe('SC'))
})
