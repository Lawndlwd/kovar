import { z } from 'zod'

/** A tool the voice can call. `slow` ones (the web, a background run) don't block the call. */
export type VoiceTool = {
  name: string
  description: string
  parameters: z.ZodType
  slow?: boolean
  execute: (args: unknown, ctx: { signal: AbortSignal }) => Promise<string>
}

/**
 * The tools as Live function declarations, plus Gemini's own Google Search when `search` is on. It is
 * off by default: a key whose plan doesn't include search grounding in Live is refused at setup
 * ("You exceeded your current quota", code 1011), even when Live itself works.
 */
export function liveDeclarations(tools: VoiceTool[], search = false): unknown[] {
  const functionDeclarations = tools.map((t) => ({
    name: t.name,
    description: t.description,
    parametersJsonSchema: z.toJSONSchema(t.parameters),
    ...(t.slow ? { behavior: 'NON_BLOCKING' } : {}),
  }))
  return [{ functionDeclarations }, ...(search ? [{ googleSearch: {} }] : [])]
}

/** Gemini sometimes sends null for an optional field: dropped before parsing. */
const stripNulls = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(stripNulls)
    : v !== null && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v)
            .filter(([, x]) => x !== null)
            .map(([k, x]) => [k, stripNulls(x)]),
        )
      : v

/** The tool's arguments, parsed by its schema (again without nulls if the first try fails). */
export function parseArgs(tool: VoiceTool, args: unknown): unknown {
  const first = tool.parameters.safeParse(args)
  if (first.success) return first.data
  const second = tool.parameters.safeParse(stripNulls(args))
  if (second.success) return second.data
  throw new Error(`Bad arguments for ${tool.name}: ${first.error.issues.map((i) => i.message).join('; ')}`)
}
