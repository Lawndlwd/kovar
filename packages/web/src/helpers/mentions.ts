/** An `@` being typed in plain text: where it starts and what follows it, up to the caret. */
export type MentionAt = { from: number; query: string }

/** The `@name` being typed just before `caret` (after a space, a bracket or the start), or null. */
export function mentionAt(text: string, caret: number): MentionAt | null {
  const before = text.slice(Math.max(0, caret - 40), caret)
  const query = before.match(/(?:^|[\s(])@([\p{L}\p{N}._-]{0,30})$/u)?.[1]
  return query === undefined ? null : { from: caret - query.length - 1, query }
}

/** `text` with the typed `@query` replaced by `@handle `, and where the caret goes after it. */
export function putMention(text: string, at: MentionAt, handle: string): { text: string; caret: number } {
  const put = `@${handle} `
  const end = at.from + 1 + at.query.length
  return { text: text.slice(0, at.from) + put + text.slice(end).replace(/^ /, ''), caret: at.from + put.length }
}

/** `@handle` as the server reads it (api/src/studio/mentions.ts). */
const MENTION = /(^|[^\p{L}\p{N}_@/.])@([a-z0-9][a-z0-9-]{0,31})(?![\p{L}\p{N}_-])/gu

/** A text cut into plain runs and mentions of known `handles`, to show those as chips. */
export function mentionParts(text: string, handles: ReadonlySet<string>): Array<{ text: string; handle?: string }> {
  const out: Array<{ text: string; handle?: string }> = []
  let last = 0
  for (const m of text.matchAll(MENTION)) {
    const handle = m[2] ?? ''
    if (!handles.has(handle)) continue
    const start = m.index + (m[1] ?? '').length
    if (start > last) out.push({ text: text.slice(last, start) })
    out.push({ text: `@${handle}`, handle })
    last = start + handle.length + 1
  }
  if (last < text.length) out.push({ text: text.slice(last) })
  return out
}
