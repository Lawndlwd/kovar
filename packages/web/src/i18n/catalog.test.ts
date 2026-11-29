import { describe, expect, it } from 'vitest'

import en from '../locales/en.json'
import { CATALOGS, LANGUAGES } from './catalogs'

// The catalogs and the code agree: every key the code asks for is in en.json, every key in en.json is
// asked for somewhere, and every other language translates all of it (English keys only, the same
// placeholders and tags).

const sources = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!../test/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

const PLURAL_FORMS = new Set(['zero', 'one', 'two', 'few', 'many', 'other'])

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** Every message of a catalog by key: a string, or its plural forms. */
function messages(catalog: unknown, prefix = ''): Map<string, string | Record<string, string>> {
  const out = new Map<string, string | Record<string, string>>()
  if (!isRecord(catalog)) return out
  for (const [k, v] of Object.entries(catalog)) {
    const key = prefix ? `${prefix}.${k}` : k
    if (typeof v === 'string') out.set(key, v)
    else if (isRecord(v) && typeof v.other === 'string')
      out.set(key, Object.fromEntries(Object.entries(v).map(([form, text]) => [form, String(text)])))
    else for (const [kk, vv] of messages(v, key)) out.set(kk, vv)
  }
  return out
}

/** The keys the code asks for: `t('…')` and `<Trans k="…">`. */
const usedKeys = new Set(
  Object.values(sources).flatMap((src) =>
    [...src.matchAll(/\bt\(\s*'([\w.]+)'/g), ...src.matchAll(/\bk="([\w.]+)"/g)].map((m) => m[1] ?? ''),
  ),
)

/** A message's `{placeholders}` and `<tags>`, which a translation must keep. */
const slots = (m: string | Record<string, string>) =>
  [...new Set([...(typeof m === 'string' ? m : (m.other ?? '')).matchAll(/\{\w+\}|<\/?\w+>/g)].map((x) => x[0]))]
    .toSorted()
    .join(' ')

const english = messages(en)

describe('en.json', () => {
  it('has every key the code asks for', () => {
    expect([...usedKeys].filter((k) => !english.has(k))).toEqual([])
  })

  it('has no key the code never asks for', () => {
    // server.* are looked up by the server's own words (serverMessages.test.ts checks them).
    expect([...english.keys()].filter((k) => !usedKeys.has(k) && !k.startsWith('server.'))).toEqual([])
  })

  it('writes plural forms with an `other` and only CLDR form names', () => {
    const bad = [...english].filter(
      ([, m]) => typeof m !== 'string' && Object.keys(m).some((form) => !PLURAL_FORMS.has(form)),
    )
    expect(bad).toEqual([])
  })
})

describe.each(LANGUAGES.filter((l) => l.code !== 'en'))('$code.json', ({ code }) => {
  const translated = messages(CATALOGS[code])

  it('translates English keys only, each as the same kind of message', () => {
    const bad = [...translated].filter(([k, m]) => {
      const source = english.get(k)
      return source === undefined || typeof source !== typeof m
    })
    expect(bad.map(([k]) => k)).toEqual([])
  })

  it('translates every English message', () => {
    expect([...english.keys()].filter((k) => !translated.has(k))).toEqual([])
  })

  it('writes plural forms with an `other` and only CLDR form names', () => {
    const bad = [...translated].filter(
      ([, m]) => typeof m !== 'string' && Object.keys(m).some((form) => !PLURAL_FORMS.has(form)),
    )
    expect(bad.map(([k]) => k)).toEqual([])
  })

  it('keeps every placeholder and tag of the English message', () => {
    const bad = [...translated].filter(([k, m]) => {
      const source = english.get(k)
      return source !== undefined && slots(source) !== slots(m)
    })
    expect(bad.map(([k]) => k)).toEqual([])
  })
})
