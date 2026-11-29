import { describe, expect, it } from 'vitest'

import { triggerAt } from './helpers'

describe('triggerAt', () => {
  it('opens the people menu on @ and the link menu on [[', () => {
    expect(triggerAt('ask @fi')).toEqual({ kind: '@', query: 'fi', length: 3 })
    expect(triggerAt('see [[brand lo')).toEqual({ kind: '[[', query: 'brand lo', length: 10 })
    expect(triggerAt('[[')).toEqual({ kind: '[[', query: '', length: 2 })
  })

  it('opens the block menu on / at the line start or after a space, never inside an address', () => {
    expect(triggerAt('/')).toEqual({ kind: '/', query: '', length: 1 })
    expect(triggerAt('then /head')).toEqual({ kind: '/', query: 'head', length: 5 })
    expect(triggerAt('see https://a.b/c')).toBeNull()
    expect(triggerAt('and/or')).toBeNull()
  })

  it('stays shut for mail addresses and closed links', () => {
    expect(triggerAt('me@mail')).toBeNull()
    expect(triggerAt('see [[logo]] now')).toBeNull()
  })
})
