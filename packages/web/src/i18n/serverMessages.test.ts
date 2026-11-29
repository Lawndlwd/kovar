import { parseSync } from 'oxc-parser'
import { describe, expect, it } from 'vitest'

import en from '../locales/en.json'
import { serverMessage } from './t'

// The server writes its errors in English and the app shows them through `serverMessage`, which finds
// them among the `server.*` messages of en.json. Every message the API can answer with must be there
// (else it can't be translated), and every `server.*` message must still be one the server sends.

const server = import.meta.glob<string>(
  [
    '../../../api/src/**/*.ts',
    '../../../jobs/src/**/*.ts',
    '!../../../*/src/**/*.test.ts',
    // What only the AI reads: its tools' answers and the studio client it drives.
    '!../../../jobs/src/mcp/**',
    '!../../../jobs/src/studio/client.ts',
    '!../../../jobs/src/connections/client.ts',
    '!../../../jobs/src/opencode.ts',
    '!../../../api/src/voice/agents.ts',
  ],
  { query: '?raw', import: 'default', eager: true },
)

/** Helpers whose message argument the API answers with. */
const MESSAGE_ARG: Record<string, number> = { badRequest: 0, notFound: 0, conflict: 0, httpError: 1, fail: 1 }

type Node = { type: string; start: number; end: number } & Record<string, unknown>

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const isNode = (v: unknown): v is Node => isRecord(v) && typeof v.type === 'string' && 'start' in v

function* walk(n: unknown): Generator<Node> {
  if (Array.isArray(n)) {
    for (const c of n) yield* walk(c)
    return
  }
  if (!isNode(n)) return
  yield n
  for (const [k, v] of Object.entries(n)) if (k !== 'type' && typeof v === 'object') yield* walk(v)
}

const nameOf = (n: unknown) => {
  if (!isNode(n)) return ''
  if (n.type === 'Identifier') return typeof n.name === 'string' ? n.name : ''
  if (n.type === 'MemberExpression')
    return isNode(n.property) && typeof n.property.name === 'string' ? n.property.name : ''
  return ''
}

/** A message as the server writes it, every `${…}` as `{}`: "Unknown memory \"{}\"". */
function shapes(n: unknown): string[] {
  if (!isNode(n)) return []
  if (n.type === 'Literal') return typeof n.value === 'string' ? [n.value] : []
  if (n.type === 'TemplateLiteral' && Array.isArray(n.quasis)) {
    const cooked = n.quasis.map((q: unknown) =>
      isNode(q) && isRecord(q.value) && typeof q.value.cooked === 'string' ? q.value.cooked : '',
    )
    return [cooked.join('{}')]
  }
  if (n.type === 'ConditionalExpression') return [...shapes(n.consequent), ...shapes(n.alternate)]
  if (n.type === 'LogicalExpression') return shapes(n.right)
  return []
}

/** Every message the API can answer an error with. */
function serverShapes(file: string, source: string): string[] {
  const { program } = parseSync(file, source, { lang: 'ts' })
  const found: string[] = []
  for (const n of walk(program)) {
    if (n.type === 'CallExpression' && Array.isArray(n.arguments)) {
      const at = MESSAGE_ARG[nameOf(n.callee)]
      if (at !== undefined) found.push(...shapes(n.arguments[at]))
    }
    if (
      n.type === 'Property' &&
      (nameOf(n.key) === 'error' || (file.includes('/voice/') && nameOf(n.key) === 'message'))
    )
      found.push(...shapes(n.value))
  }
  // A reason code ("dropped") isn't a message: a message has a space or starts with a capital.
  return found.filter((s) => /\p{L}{2,}/u.test(s) && (/\s/.test(s) || /^\p{Lu}/u.test(s)))
}

const sent = new Set(Object.entries(server).flatMap(([file, source]) => serverShapes(file, source)))
const known = new Map(Object.entries(en.server).map(([key, text]) => [text.replaceAll(/\{\w+\}/g, '{}'), key]))

describe('server messages', () => {
  it('are all in en.json, so the app can show them in its language', () => {
    expect([...sent].filter((s) => !known.has(s))).toEqual([])
  })

  it('in en.json are all still sent by the server', () => {
    expect([...known.keys()].filter((s) => !sent.has(s))).toEqual([])
  })

  it('come back with their values in place', () => {
    expect(serverMessage('Unknown memory "habits"')).toBe('Unknown memory "habits"')
    expect(serverMessage("youtube: that isn't a youtube link")).toBe("youtube: that isn't a youtube link")
    expect(serverMessage('Unknown piece')).toBe('Unknown piece')
    expect(serverMessage('Something the catalog has never seen')).toBe('Something the catalog has never seen')
  })
})
