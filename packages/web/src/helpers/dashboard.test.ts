import { describe, expect, it } from 'vitest'

import { channelOf, pieceOf, stageOf } from '../test/studio'
import {
  averageViews,
  bySeries,
  followsSince,
  postedToday,
  rangeDays,
  toApprove,
  topPieces,
  viewsByDay,
} from './dashboard'

const today = new Date(2026, 10, 28, 15)
const at = (d: number, h = 12) => new Date(2026, 10, d, h).getTime()
const live = (o: Parameters<typeof pieceOf>[0], d: number) =>
  pieceOf({ posts: [{ platform: 'youtube', state: 'live', postedAt: at(d) }], ...o })

describe('dashboard', () => {
  it('counts what went out today against the channels’ targets', () => {
    const channels = [
      channelOf({ perDayMax: 3 }),
      channelOf({ id: 'ar', name: 'Arabic', language: 'ar', perDayMax: 2 }),
    ]
    const r = postedToday(
      [live({ id: 'a' }, 28), live({ id: 'b' }, 27), live({ id: 'c', channelId: 'ar' }, 28)],
      channels,
      today,
    )
    expect(r).toMatchObject({ done: 2, target: 5, sub: 'EN 1/3 · AR 1/2' })
    expect(r.per.map((c) => [c.channel.id, c.done, c.target])).toEqual([
      [channels[0]?.id, 1, 3],
      ['ar', 1, 2],
    ])
  })

  it('counts what waits for a review, by stage', () => {
    const stages = [stageOf({ id: 's', name: 'Script' }), stageOf({ id: 'f', name: 'Final check' })]
    const r = toApprove(
      [
        pieceOf({ stageId: 's', approval: 'waiting' }),
        pieceOf({ stageId: 's', approval: 'new-version' }),
        pieceOf({ stageId: 'f', approval: 'waiting' }),
      ],
      stages,
    )
    expect(r).toEqual({ count: 3, sub: '2 SCRIPT · 1 FINAL CHECK' })
  })

  it('adds up views and follows by day, best and by series', () => {
    const ps = [
      live({ id: 'a', views: 100, follows: 5, seriesId: 'x' }, 27),
      live({ id: 'b', views: 300, follows: 7, seriesId: 'x' }, 28),
      live({ id: 'c', views: 50, seriesId: 'y' }, 20),
    ]
    expect(averageViews(ps, 2)).toBe(200)
    expect(followsSince(ps, at(26))).toBe(12)
    const days = rangeDays(today, 3)
    expect(days).toEqual(['2026-11-26', '2026-11-27', '2026-11-28'])
    expect(viewsByDay(ps, 'en', days)).toEqual([0, 100, 300])
    expect(topPieces(ps, 1).map((p) => p.id)).toEqual(['b'])
    const series = [
      { id: 'x', key: 'X', name: 'X', format: 'video', channelId: null, pages: [], fields: [] },
      { id: 'y', key: 'Y', name: 'Y', format: 'video', channelId: null, pages: [], fields: [] },
    ]
    expect(bySeries(ps, series)).toEqual([
      { id: 'x', name: 'X', live: 2, avg: 200 },
      { id: 'y', name: 'Y', live: 1, avg: 50 },
    ])
  })
})
