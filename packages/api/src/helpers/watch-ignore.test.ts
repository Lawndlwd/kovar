import { describe, expect, it } from 'vitest'

import { watchIgnored } from './watch-ignore.js'

describe('watchIgnored', () => {
  it('always skips build and git folders', () => {
    const skip = watchIgnored('')
    expect(skip('/ws/node_modules/x/index.js')).toBe(true)
    expect(skip('/ws/.git')).toBe(true)
    expect(skip('/ws/app/dist/a.js')).toBe(true)
    expect(skip('/ws/notes/distant.md')).toBe(false)
  })

  it('also skips the folder names given, at any depth, and only whole names', () => {
    const skip = watchIgnored(' genbox , media.raw ')
    expect(skip('/ws/genbox')).toBe(true)
    expect(skip('/ws/genbox/projects/a/frames/0001.png')).toBe(true)
    expect(skip('/ws/sub/media.raw/clip.mov')).toBe(true)
    expect(skip('/ws/genboxes/a.md')).toBe(false)
    expect(skip('/ws/mediaXraw/a.md')).toBe(false)
  })

  it("skips the inside of hidden folders, but not kovar's own or hidden files", () => {
    const skip = watchIgnored('')
    expect(skip('app/.cache/models/a.bin')).toBe(true)
    expect(skip('.venv/lib/x.py')).toBe(true)
    expect(skip('.kovar/memory/rule.md')).toBe(false)
    expect(skip('.opencode/jobs/daily.md')).toBe(false)
    expect(skip('Sprint/.board.json')).toBe(false)
    expect(skip('notes/plan.md')).toBe(false)
  })

  it('ignores empty entries and anything that is a path, not a name', () => {
    const skip = watchIgnored(',, a/b ,')
    expect(skip('/ws/a/b/c.md')).toBe(false)
    expect(skip('/ws/notes.md')).toBe(false)
  })
})
