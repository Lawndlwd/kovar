// Turning a message key into text: lookup with fallback, `{name}` placeholders, plural forms, and
// which language and writing direction to use.

import type { MessageParams } from '../types/i18n'

type Forms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const isForms = (v: unknown): v is Forms => isRecord(v) && typeof v.other === 'string'

/** The message at a dotted key (`studio.inbox.empty`): a string, plural forms, or undefined. */
export function lookup(catalog: unknown, key: string): string | Forms | undefined {
  let node = catalog
  for (const part of key.split('.')) {
    if (!isRecord(node)) return undefined
    node = node[part]
  }
  return typeof node === 'string' || isForms(node) ? node : undefined
}

/** Fills `{name}` placeholders; one without a value is left as written. */
export const interpolate = (template: string, params: MessageParams = {}): string =>
  template.replaceAll(/\{(\w+)\}/g, (whole, name: string) => {
    const value = params[name]
    return value === undefined ? whole : String(value)
  })

/** The form for `count` by the language's plural rules; `zero`, when written, wins for 0. */
export function pluralForm(forms: Forms, count: number, language: string): string {
  if (count === 0 && forms.zero !== undefined) return forms.zero
  return forms[new Intl.PluralRules(language).select(count)] ?? forms.other
}

/** The message for `key` in the first catalog that has it, unfilled; undefined when none has it. */
export function findMessage(
  catalogs: ReadonlyArray<{ language: string; catalog: unknown }>,
  key: string,
): { language: string; message: string | Forms } | undefined {
  for (const { language, catalog } of catalogs) {
    const message = lookup(catalog, key)
    if (message !== undefined) return { language, message }
  }
  return undefined
}

/**
 * The text for `key` in the first catalog that has it (the language's own, then English), with its
 * placeholders filled. A key no catalog has comes back as itself, so a gap shows instead of breaking.
 */
export function translate(
  catalogs: ReadonlyArray<{ language: string; catalog: unknown }>,
  key: string,
  params?: MessageParams,
): string {
  const found = findMessage(catalogs, key)
  if (!found) return key
  const { language, message } = found
  if (typeof message === 'string') return interpolate(message, params)
  const count = params?.count
  return interpolate(pluralForm(message, typeof count === 'number' ? count : Number(count), language), params)
}

/**
 * The values a message's placeholders hold in `text`, when `text` is that message filled in:
 * ("Unknown memory \"{name}\"", "Unknown memory \"habits\"") → { name: "habits" }; undefined when it isn't.
 * A placeholder used twice must hold the same value both times.
 */
export function templateParams(template: string, text: string): MessageParams | undefined {
  const names: string[] = []
  const pattern = template
    .split(/(\{\w+\})/)
    .map((part) => {
      const name = /^\{(\w+)\}$/.exec(part)?.[1]
      if (name === undefined) return part.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')
      if (names.includes(name)) return `\\k<${name}>`
      names.push(name)
      return `(?<${name}>[\\s\\S]+?)`
    })
    .join('')
  const match = new RegExp(`^${pattern}$`).exec(text)
  if (!match) return undefined
  return Object.fromEntries(names.map((n) => [n, match.groups?.[n] ?? '']))
}

/** A message split at its tags: text, or a `<name>…</name>` around more of the same. */
export type RichPart = string | { tag: string; parts: RichPart[] }

/**
 * Splits "Delete <b>{title}</b>?" into its text and tags, so a sentence with bold words or links stays
 * one message for translators. A tag without its closing tag stays as text.
 */
export function richParts(text: string): RichPart[] {
  const out: RichPart[] = []
  let rest = text
  for (;;) {
    const open = /<(\w+)>/.exec(rest)
    if (!open) break
    const tag = open[1] ?? ''
    const close = rest.indexOf(`</${tag}>`, open.index)
    if (close === -1) break
    if (open.index > 0) out.push(rest.slice(0, open.index))
    out.push({ tag, parts: richParts(rest.slice(open.index + open[0].length, close)) })
    rest = rest.slice(close + tag.length + 3)
  }
  if (rest) out.push(rest)
  return out
}

/**
 * The language to show: the one chosen in Settings, or else the first of the browser's preferred
 * languages the app has (`fr-CA` → `fr`), or else the first available (English).
 */
export function resolveLanguage<L extends string>(
  choice: string,
  preferred: readonly string[],
  available: readonly [L, ...L[]],
): L {
  const has = (code: string): code is L => available.some((l) => l === code)
  if (has(choice)) return choice
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0] ?? ''
    if (has(base)) return base
  }
  return available[0]
}

// Languages written right to left (ISO 639-1 / -3 codes).
const RTL = new Set(['ar', 'arc', 'ckb', 'dv', 'fa', 'he', 'iw', 'ps', 'sd', 'ug', 'ur', 'yi'])

/** The writing direction of a language tag: `ar`, `he-IL`, `fa` → rtl; the rest ltr. */
export const textDirection = (tag: string): 'ltr' | 'rtl' =>
  RTL.has(tag.toLowerCase().split('-')[0] ?? '') ? 'rtl' : 'ltr'
