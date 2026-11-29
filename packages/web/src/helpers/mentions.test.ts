import { describe, expect, it } from 'vitest'

import { mentionAt, mentionParts, putMention } from './mentions'

describe('mentionAt', () => {
  it('finds the @ being typed before the caret', () => {
    expect(mentionAt('hi @fi', 6)).toEqual({ from: 3, query: 'fi' })
    expect(mentionAt('@', 1)).toEqual({ from: 0, query: '' })
    expect(mentionAt('(@dana', 6)).toEqual({ from: 1, query: 'dana' })
  })

  it('ignores mail addresses and an @ already left behind', () => {
    expect(mentionAt('me@mail', 7)).toBeNull()
    expect(mentionAt('@dana is here', 13)).toBeNull()
  })
})

describe('putMention', () => {
  it('replaces the typed query with the handle and a space', () => {
    expect(putMention('ask @fi now', { from: 4, query: 'fi' }, 'fiana')).toEqual({
      text: 'ask @fiana now',
      caret: 11,
    })
    expect(putMention('@', { from: 0, query: '' }, 'ai')).toEqual({ text: '@ai ', caret: 4 })
  })
})

describe('mentionParts', () => {
  it('cuts out mentions of known handles only', () => {
    expect(mentionParts('@fiana can you check? cc @nobody and @ai.', new Set(['fiana', 'ai']))).toEqual([
      { text: '@fiana', handle: 'fiana' },
      { text: ' can you check? cc @nobody and ' },
      { text: '@ai', handle: 'ai' },
      { text: '.' },
    ])
    expect(mentionParts('mail me@fiana.com', new Set(['fiana']))).toEqual([{ text: 'mail me@fiana.com' }])
  })
})
