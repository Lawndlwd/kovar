import { describe, expect, it } from 'vitest'

import { pieceOf, stageOf } from '../test/studio'
import { platformDots, postAtLabel, reviewLabel, tableGroups, tableNumber } from './pieceTable'

const stages = [
  stageOf({ id: 'idea', name: 'Idea', position: 0 }),
  stageOf({ id: 'script', name: 'Script', review: true, position: 1 }),
  stageOf({ id: 'post', name: 'To post', kind: 'post', position: 2 }),
]

describe('pieces table', () => {
  it('puts what waits for a review first, then each stage, leaving out empty ones', () => {
    const groups = tableGroups(
      [
        pieceOf({ id: 'a', stageId: 'script', approval: 'waiting' }),
        pieceOf({ id: 'b', stageId: 'post' }),
        pieceOf({ id: 'c', stageId: 'idea', dropped: true }),
      ],
      stages,
      false,
    )
    expect(groups.map((g) => `${g.name}:${g.rows.map((r) => r.id).join('')}`)).toEqual(['TO APPROVE:a', 'TO POST:b'])
  })

  it('says where it stands with review', () => {
    expect(reviewLabel(pieceOf({ stageId: 'script', approval: 'waiting' }), stages, true)).toEqual({
      label: 'WAITS FOR YOU',
      bad: true,
    })
    expect(reviewLabel(pieceOf({ stageId: 'post' }), stages, true).label).toBe('APPROVED')
    expect(reviewLabel(pieceOf({ stageId: 'idea' }), stages, true).label).toBe('—')
  })

  it('marks each platform in the channel’s order, and numbers with commas', () => {
    const p = pieceOf({
      posts: [
        { platform: 'tiktok', state: 'todo', postedAt: null },
        { platform: 'youtube', state: 'live', postedAt: 1 },
        { platform: 'instagram', state: 'failed', postedAt: null },
      ],
    })
    expect(platformDots(p, { platforms: ['youtube', 'tiktok', 'instagram'] })).toBe('● ○ ✕')
    expect(platformDots(pieceOf(), undefined)).toBe('—')
    expect(tableNumber(12_400)).toBe('12,400')
    expect(tableNumber(null)).toBe('—')
  })

  it('shows when it was posted, else when it should be', () => {
    const now = new Date(2026, 10, 28, 9)
    expect(postAtLabel(pieceOf({ postAt: '2026-11-28 18:00' }), now)).toBe('TODAY 18:00')
    expect(postAtLabel(pieceOf(), now)).toBe('—')
  })
})
