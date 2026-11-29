import { describe, expect, it } from 'vitest'

import css from './kovar.css?raw'

// Big text scales with the screen (the --fs-N tokens in kovar.css): a heading written as fixed pixels
// would stay desktop-sized on a phone, so 20 px and more must go through a token.
const components = import.meta.glob<string>(['./**/*.tsx', '!./**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

describe('font sizes', () => {
  it('of 20 px and more use a scaling token in the stylesheet', () => {
    const fixed = [...css.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)].filter((m) => Number(m[1]) >= 20)
    expect(fixed.map((m) => m[0])).toEqual([])
  })

  it('of 20 px and more use a scaling token in components too', () => {
    const fixed = Object.entries(components).flatMap(([file, text]) =>
      [...text.matchAll(/fontSize:\s*(\d+)/g)].filter((m) => Number(m[1]) >= 20).map((m) => `${file}: ${m[0]}`),
    )
    expect(fixed).toEqual([])
  })

  it('every token the stylesheet uses exists', () => {
    const defined = new Set([...css.matchAll(/(--fs-\d+):/g)].map((m) => m[1]))
    const used = [...new Set([...css.matchAll(/var\((--fs-\d+)\)/g)].map((m) => m[1]))]
    expect(used.filter((u) => !defined.has(u))).toEqual([])
  })
})
