import { describe, expect, it } from 'vitest'

import { pieceOf, stageOf } from '../test/studio'
import { cardFlag, cardWhen, compactNumber, platformChips, whenLabel } from './pieceCard'

const base = pieceOf()
const now = new Date(2026, 10, 28, 9, 0)

describe('piece cards', () => {
  it('say numbers short', () => {
    expect(compactNumber(12_400)).toBe('12.4K')
    expect(compactNumber(3000)).toBe('3K')
    expect(compactNumber(980)).toBe('980')
    expect(compactNumber(2_500_000)).toBe('2.5M')
  })

  it('say when it goes out the way people say it', () => {
    expect(whenLabel('2026-11-28 18:00', now)).toBe('TODAY 18:00')
    expect(whenLabel('2026-11-29', now)).toBe('TOMORROW')
    expect(whenLabel('2026-12-01 09:30', now)).toBe('TUE 09:30')
    expect(whenLabel('2026-12-24', now)).toBe('24 DEC')
  })

  it('flag what waits for you in red, and what waits for others plainly', () => {
    expect(cardFlag({ ...base, approval: 'waiting' }, true)).toEqual({ label: 'WAITS FOR YOU', bad: true })
    expect(cardFlag({ ...base, approval: 'waiting' }, false)).toEqual({ label: 'IN REVIEW', bad: false })
    expect(cardFlag({ ...base, approval: 'sent-back' }, true)).toEqual({ label: 'SENT BACK', bad: false })
    expect(cardFlag(base, true)).toBeNull()
  })

  it('show views once live, the time before', () => {
    const live = stageOf({ kind: 'live' })
    expect(cardWhen({ ...base, views: 12_400 }, live, now)).toBe('12.4K VIEWS · 24H')
    expect(cardWhen({ ...base, postAt: '2026-11-28 18:00' }, stageOf({ kind: 'post' }), now)).toBe('TODAY 18:00')
  })

  it('give each platform a chip with where it stands', () => {
    const p = pieceOf({
      posts: [
        { platform: 'youtube', state: 'live', postedAt: 1 },
        { platform: 'tiktok', state: 'todo', postedAt: null },
        { platform: 'instagram', state: 'failed', postedAt: null },
      ],
    })
    expect(platformChips(p).map((c) => `${c.short}:${c.state}`)).toEqual(['YT:live', 'TT:todo', 'IG:failed'])
    expect(platformChips(p, ['instagram', 'youtube']).map((c) => c.short)).toEqual(['IG', 'YT', 'TT'])
  })
})
