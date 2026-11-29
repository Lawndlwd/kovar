import { parseSync } from 'oxc-parser'
import { describe, expect, it } from 'vitest'

// Finds UI text written in the code instead of in locales/en.json: JSX text, text in UI attributes
// (aria-label, title, placeholder, label…), in UI object fields (label, title, body, confirmLabel…)
// and in toasts. Each finding is `file:line  text`; the fix is a key in en.json and `t('…')`.

const sources = import.meta.glob<string>(
  ['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!../test/**', '!../**/*.d.ts'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
)

/** Attributes whose value people read (or hear, for aria-*). */
const UI_ATTRS = new Set([
  'label',
  'aria-label',
  'ariaLabel',
  'aria-valuetext',
  'placeholder',
  'title',
  'alt',
  'help',
  'meta',
  'sub',
  'heading',
  'kicker',
  'addLabel',
  'path',
  'where',
  'never',
  'can',
  'access',
  'emptyLabel',
  'confirmLabel',
])

/** Object fields that hold text shown to people. */
const UI_FIELDS = new Set([
  'label',
  'title',
  'body',
  'text',
  'lede',
  'desc',
  'hint',
  'help',
  'message',
  'placeholder',
  'heading',
  'confirmLabel',
  'cancelLabel',
  'ariaLabel',
  'word',
  'error',
])

/** Text that is the same in every language: names, file names, units. */
const SAME_IN_EVERY_LANGUAGE = new Set(['OpenCode', 'YouTube', 'vidIQ', 'Claude Code', 'English', 'Français'])

type Node = { type: string; start: number; end: number } & Record<string, unknown>

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const isNode = (v: unknown): v is Node => isRecord(v) && typeof v.type === 'string' && 'start' in v

/** A word of two letters or more: what makes a string language rather than a symbol or code. */
const isLanguage = (s: string) => /\p{L}{2,}/u.test(s) && !SAME_IN_EVERY_LANGUAGE.has(s.trim())

const nameOf = (n: unknown): string => {
  if (!isNode(n)) return ''
  if (n.type === 'Identifier' || n.type === 'JSXIdentifier') return typeof n.name === 'string' ? n.name : ''
  if (n.type === 'Literal') return typeof n.value === 'string' ? n.value : ''
  if (n.type === 'JSXNamespacedName') return `${nameOf(n.namespace)}:${nameOf(n.name)}`
  return ''
}

/** Text in a value position: the literal itself, the branches of `? :` and `||`/`??`, array items. */
function textsIn(n: unknown, out: Node[]) {
  if (!isNode(n)) return
  switch (n.type) {
    case 'Literal':
      if (typeof n.value === 'string' && isLanguage(n.value)) out.push(n)
      return
    case 'TemplateLiteral': {
      const quasis = Array.isArray(n.quasis) ? n.quasis : []
      const raw = quasis
        .map((q: unknown) =>
          isNode(q) && isRecord(q.value) && typeof q.value.cooked === 'string' ? q.value.cooked : '',
        )
        .join(' ')
      if (isLanguage(raw)) out.push(n)
      return
    }
    case 'ConditionalExpression':
      textsIn(n.consequent, out)
      textsIn(n.alternate, out)
      return
    case 'LogicalExpression':
      if (n.operator !== '&&') textsIn(n.left, out)
      textsIn(n.right, out)
      return
    case 'ArrayExpression':
      for (const e of Array.isArray(n.elements) ? n.elements : []) textsIn(e, out)
      return
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'ParenthesizedExpression':
      textsIn(n.expression, out)
  }
}

/** Every node of the tree with its parent. */
function* walk(n: unknown, parent?: Node): Generator<{ node: Node; parent: Node | undefined }> {
  if (Array.isArray(n)) {
    for (const c of n) yield* walk(c, parent)
    return
  }
  if (!isNode(n)) return
  yield { node: n, parent }
  for (const [k, v] of Object.entries(n)) if (k !== 'type' && typeof v === 'object') yield* walk(v, n)
}

function findText(file: string, source: string): string[] {
  const { program } = parseSync(file, source, { lang: file.endsWith('.tsx') ? 'tsx' : 'ts' })
  const found: Node[] = []
  for (const { node, parent } of walk(program)) {
    switch (node.type) {
      case 'JSXText':
        if (typeof node.value === 'string' && isLanguage(node.value)) found.push(node)
        break
      case 'JSXAttribute':
        // A route's `path` is a URL pattern, not the breadcrumb `path` of a page bar.
        if (UI_ATTRS.has(nameOf(node.name)) && !(parent && nameOf(parent.name) === 'Route')) {
          const v = node.value
          textsIn(isNode(v) && v.type === 'JSXExpressionContainer' ? v.expression : v, found)
        }
        break
      case 'JSXExpressionContainer':
        if (parent?.type === 'JSXElement' || parent?.type === 'JSXFragment') textsIn(node.expression, found)
        break
      case 'Property':
        if (UI_FIELDS.has(nameOf(node.key)) && !node.computed) textsIn(node.value, found)
        break
      case 'CallExpression':
        if (nameOf(node.callee) === 'toast' && Array.isArray(node.arguments)) textsIn(node.arguments[0], found)
        break
      case 'AssignmentPattern':
        if (UI_FIELDS.has(nameOf(node.left))) textsIn(node.right, found)
        break
    }
  }
  const lineOf = (offset: number) => source.slice(0, offset).split('\n').length
  return [...new Set(found)].map(
    (n) => `${file.replace('../', 'src/')}:${lineOf(n.start)}  ${source.slice(n.start, n.end).replaceAll(/\s+/g, ' ')}`,
  )
}

describe('route paths', () => {
  it('are never translated: a URL is the same in every language', () => {
    const translated = Object.entries(sources).flatMap(([file, source]) =>
      [...source.matchAll(/<Route\b[^>]*\bpath=\{t\(/g)].map(
        (m) => `${file}:${source.slice(0, m.index).split('\n').length}`,
      ),
    )
    expect(translated).toEqual([])
  })
})

describe('UI text', () => {
  it('lives in locales/en.json, not in the code', () => {
    const found = Object.entries(sources).flatMap(([file, source]) => findText(file, source))
    expect(found).toEqual([])
  })

  it('is found in JSX text, UI attributes, UI fields and toasts', () => {
    const source = [
      'const a = <p title="Open it">Hello</p>',
      "const b = { label: cond ? 'Yes' : 'No', id: 'not-text' }",
      'toast(`Saved ${n}`)',
      'const c = <IconButton label="⌘K" aria-label={t(\'x\')} />',
    ].join('\n')
    expect(findText('../x.tsx', source)).toEqual([
      'src/x.tsx:1  "Open it"',
      'src/x.tsx:1  Hello',
      "src/x.tsx:2  'Yes'",
      "src/x.tsx:2  'No'",
      'src/x.tsx:3  `Saved ${n}`',
    ])
  })
})
