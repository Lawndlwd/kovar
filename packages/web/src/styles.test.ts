import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

// Read from disk: under Vitest `kovar.css?raw` comes back empty (its CSS handling), which let every
// check below pass on nothing.
const css = readFileSync(new URL('kovar.css', import.meta.url), 'utf8')

// Big text scales with the screen (the --fs-N tokens in kovar.css): a heading written as fixed pixels
// would stay desktop-sized on a phone, so 20 px and more must go through a token.
const components = import.meta.glob<string>(['./**/*.tsx', '!./**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

// A control is a box of fixed height: if its words wrap, the second line spills out of the box
// ("LEFT TO / RIGHT" in a 32 px pill). So every one keeps its words on one line; a group of them
// wraps whole controls instead. Icon-only boxes have no words to break.
const ICON_ONLY = new Set(['.ibtn', '.av', '.checkbox'])

const rules = [...css.matchAll(/(?:^|[}\n])\s*(?:\/\*[^*]*\*\/\s*)?([^{}@/]+)\{([^{}]*)\}/g)].map(
  ([, sel = '', body = '']) => ({ sel: sel.trim(), body }),
)
/** Base classes that already keep their words on one line (`.btn`, `.link`…): a compound one inherits it. */
const oneLine = new Set(
  rules.filter((r) => /^\.[\w-]+$/.test(r.sel) && r.body.includes('white-space:nowrap')).map((r) => r.sel),
)
const classesOf = (sel: string) => sel.match(/\.[\w-]+/g) ?? []

describe('controls', () => {
  it('of fixed height never wrap their words', () => {
    const controls = rules.filter((r) => r.body.includes('display:inline-flex') && /(?:^|;)height:/.test(r.body))
    const wrapping = controls
      .filter(
        (r) =>
          !ICON_ONLY.has(r.sel) &&
          !r.body.includes('white-space:nowrap') &&
          !classesOf(r.sel).some((c) => oneLine.has(c)),
      )
      .map((r) => r.sel)
    expect(controls.length).toBeGreaterThan(5)
    expect(wrapping).toEqual([])
  })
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
