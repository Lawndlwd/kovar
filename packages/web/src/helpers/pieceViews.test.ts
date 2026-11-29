import { describe, expect, it } from 'vitest'

import { channelOf, pieceOf, studioOf } from '../test/studio'
import {
  builtInViews,
  filterCount,
  filterFromParams,
  filterParams,
  matches,
  readSavedViews,
  viewOf,
} from './pieceViews'

const piece = pieceOf
const studio = studioOf({ channels: [channelOf(), channelOf({ id: 'ar', name: 'Arabic' })] })

describe('piece views', () => {
  it('offers all, to approve, each channel and each format beyond video', () => {
    const views = builtInViews(studio, [piece({}), piece({ format: 'carousel' })])
    expect(views.map((v) => v.name)).toEqual([
      'All pieces',
      'To approve',
      'English channel',
      'Arabic channel',
      'Carousels',
    ])
  })

  it('keeps what the filter asks for', () => {
    const waiting = piece({ approval: 'waiting', channelId: 'ar' })
    expect(matches(waiting, { review: true })).toBe(true)
    expect(matches(piece({ approval: 'sent-back' }), { review: true })).toBe(false)
    expect(matches(waiting, { channel: 'en' })).toBe(false)
    expect(matches(piece({ channelId: null }), { channel: '' })).toBe(true)
    expect(filterCount({ channel: 'en', review: true })).toBe(2)
  })

  it('round-trips the filter through the address and finds its view', () => {
    const f = { channel: 'ar', review: true }
    const q = new URLSearchParams(Object.entries(filterParams(f)).filter((e): e is [string, string] => e[1] !== null))
    expect(filterFromParams(q)).toEqual(f)
    expect(viewOf(builtInViews(studio, []), { channel: 'ar' })?.name).toBe('Arabic channel')
  })

  it('reads saved views, and nothing from something else', () => {
    expect(readSavedViews('[{"id":"x","name":"Mine","filter":{"stage":"idea"}}]')).toEqual([
      { id: 'x', name: 'Mine', filter: { stage: 'idea' }, custom: true },
    ])
    expect(readSavedViews('not json')).toEqual([])
    expect(readSavedViews('{"a":1}')).toEqual([])
  })
})
