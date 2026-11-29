import { readdirSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { PUBLIC_FILES } from './public-files.js'

describe('public files', () => {
  it('are all in the web build, and every file of web/public is listed', () => {
    const inPublic = readdirSync(new URL('../../web/public', import.meta.url)).filter((f) => !f.startsWith('.'))
    expect(inPublic.toSorted()).toEqual([...PUBLIC_FILES].toSorted())
  })
})
