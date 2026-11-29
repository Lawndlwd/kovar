import { describe, expect, it } from 'vitest'

import { addDays, addMinutes, localStamp } from './dates.js'

describe('wall-clock arithmetic', () => {
  it('adds minutes across midnight', () => {
    expect(addMinutes('2026-09-28T23:30', 45)).toBe('2026-09-29T00:15')
  })

  it('adds minutes to a day (from midnight)', () => {
    expect(addMinutes('2026-09-28', 90)).toBe('2026-09-28T01:30')
  })

  it('adds days across a DST change without shifting', () => {
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26')
  })
})

describe('localStamp', () => {
  it('formats a moment in a timezone', () => {
    expect(localStamp(new Date('2026-09-28T12:05:00Z'), 'Europe/Paris')).toBe('2026-09-28T14:05')
  })
})
