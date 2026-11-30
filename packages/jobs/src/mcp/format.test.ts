import { describe, expect, it } from 'vitest'

import { definedOnly } from './format.js'

describe('definedOnly', () => {
  it('drops undefined values', () => {
    expect(definedOnly({ a: 1, b: undefined, c: null })).toEqual({ a: 1, c: null })
  })
})
