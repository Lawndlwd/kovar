import { describe, expect, it } from 'vitest'

import type { PieceSummary, Sprint } from '../types/studio'
import {
  currentSprint,
  dayGoal,
  daysBetween,
  isLive,
  pieceDay,
  piecesByDay,
  postedBetween,
  postTarget,
  sprintClock,
  sprintEndMoves,
} from './studioPlan'

const piece = (over: Partial<PieceSummary>): PieceSummary => ({
  id: 'p',
  key: 'V-1',
  title: 'T',
  seriesId: 's',
  format: 'video',
  channelId: null,
  stageId: 'st',
  number: null,
  numberLabel: null,
  approval: 'none',
  posts: [],
  postAt: null,
  sprintId: null,
  dropped: false,
  cover: null,
  views: null,
  follows: null,
  createdAt: 0,
  updatedAt: 0,
  ...over,
})

const at = (iso: string) => new Date(iso).getTime()

const sprint = (id: string, starts: string, ends: string): Sprint => ({
  id,
  name: id,
  starts,
  ends,
  goal: '',
  target: null,
  targetLabel: '',
  counts: [],
})

describe('the calendar', () => {
  it('puts a piece on its post date, else the day it went live, by time', () => {
    const live = piece({ id: 'a', posts: [{ platform: 'youtube', state: 'live', postedAt: at('2026-11-27T10:00') }] })
    expect(pieceDay(live)).toBe('2026-11-27')
    expect(isLive(live)).toBe(true)
    const later = piece({ id: 'b', postAt: '2026-11-27T18:00' })
    const early = piece({ id: 'c', postAt: '2026-11-27T09:00' })
    const gone = piece({ id: 'd', postAt: '2026-11-27', dropped: true })
    expect(
      piecesByDay([later, early, gone, live])
        .get('2026-11-27')
        ?.map((p) => p.id),
    ).toEqual(['a', 'c', 'b'])
  })

  it('says a channel goal plainly', () => {
    expect(dayGoal({ perDayMin: 3, perDayMax: 3 })).toBe('3 a day')
    expect(dayGoal({ perDayMin: 1, perDayMax: 2 })).toBe('1–2 a day')
    expect(dayGoal({ perDayMin: null, perDayMax: null })).toBe('')
  })
})

describe('sprints', () => {
  it('know their day, phase and what is left', () => {
    expect(daysBetween('2026-11-26', '2026-12-25')).toBe(30)
    expect(sprintClock({ starts: '2026-11-26', ends: '2026-12-25' }, '2026-11-28')).toEqual({
      phase: 'now',
      day: 3,
      total: 30,
      left: 27,
    })
    expect(sprintClock({ starts: '2026-12-26', ends: '2026-12-31' }, '2026-11-28').phase).toBe('next')
  })

  it('open the running one first, else the next', () => {
    const list = [sprint('old', '2026-10-01', '2026-10-31'), sprint('next', '2026-12-01', '2026-12-31')]
    expect(currentSprint(list, '2026-11-28')?.id).toBe('next')
    expect(currentSprint([...list, sprint('now', '2026-11-01', '2026-11-30')], '2026-11-28')?.id).toBe('now')
  })

  it('count what went live in a range against the channels’ goals', () => {
    const p = piece({ posts: [{ platform: 'x', state: 'live', postedAt: at('2026-11-27T10:00') }] })
    expect(postedBetween([p, piece({})], '2026-11-26', '2026-11-30')).toBe(1)
    expect(postedBetween([p], '2026-12-01', '2026-12-30')).toBe(0)
    const ch = {
      id: 'c',
      name: 'c',
      dir: 'ltr' as const,
      counter: null,
      platforms: [],
      nextNumber: 1,
      about: '',
      audience: '',
      language: '',
      voice: '',
      pillars: [],
    }
    expect(
      postTarget(
        [
          { ...ch, perDayMin: 3, perDayMax: 3 },
          { ...ch, perDayMin: 1, perDayMax: 2 },
        ],
        30,
      ),
    ).toBe(120)
    expect(postTarget([{ ...ch, perDayMin: null, perDayMax: null }], 30)).toBeNull()
  })
})

describe('sprintEndMoves', () => {
  it('moves the ticked pieces on and takes the others out of any sprint', () =>
    expect(sprintEndMoves(['a', 'b', 'c'], ['a', 'c'], 'next')).toEqual([
      { to: 'next', ids: ['a', 'c'] },
      { to: null, ids: ['b'] },
    ]))
  it('leaves out empty moves', () => expect(sprintEndMoves(['a'], ['a'], null)).toEqual([{ to: null, ids: ['a'] }]))
})
