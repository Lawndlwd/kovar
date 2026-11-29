import { describe, expect, it } from 'vitest'

import type { PostNumbers, PostStats } from '../types/studio'
import { postsPerDay, viewsOf } from './studioStats'

const n = (hours: number, views: number): PostNumbers => ({
  postId: 'x',
  hours,
  views,
  likes: null,
  follows: null,
  source: 'vidiq',
})

const at = (iso: string) => new Date(iso).getTime()

const post = (
  id: string,
  postedAt: string | null,
  numbers: PostNumbers[],
  state: PostStats['state'] = 'live',
): PostStats => ({
  postId: id,
  piece: {
    id,
    key: id,
    title: id,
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
  },
  platform: 'youtube',
  state,
  url: null,
  postedAt: postedAt ? at(postedAt) : null,
  numbers,
})

describe('studio stats', () => {
  it('reads a post at its latest checkpoint', () => {
    expect(viewsOf(post('a', '2026-11-20T10:00', [n(24, 100), n(168, 900), n(72, 400)]))).toBe(900)
    expect(viewsOf(post('b', '2026-11-20T10:00', []))).toBe(0)
  })

  it('counts the live posts of each day', () => {
    const stats = [
      post('a', '2026-11-20T10:00', []),
      post('b', '2026-11-20T18:00', []),
      post('c', '2026-11-21T09:00', []),
      post('d', '2026-11-21T09:00', [], 'todo'),
      post('e', null, []),
    ]
    expect(postsPerDay(stats, ['2026-11-19', '2026-11-20', '2026-11-21'])).toEqual([0, 2, 1])
  })
})
