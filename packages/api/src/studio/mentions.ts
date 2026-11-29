import { slugify } from '@kovar/jobs'

/** `@handle` in text, as the page editor writes it (code spans excluded by the editor's own rules). */
const MENTION = /(^|[^\p{L}\p{N}_@/.])@([a-z0-9][a-z0-9-]{0,31})(?![\p{L}\p{N}_-])/gu

/** kovar's own AI: mentioning @ai asks it, not a person. */
export const AI_HANDLE = 'ai'

/**
 * A readable handle per member ("Fiana" → fiana, a second "Fiana" → fiana-2). `reserved` handles
 * (@ai, the studio's agents) are never given to a person.
 */
export function memberHandles(
  members: Array<{ userId: string; name: string }>,
  reserved: Iterable<string> = [AI_HANDLE],
): Map<string, string> {
  const byHandle = new Map<string, string>()
  const taken = new Set<string>(reserved)
  for (const m of members.toSorted((a, b) => a.userId.localeCompare(b.userId))) {
    const base = slugify(m.name, 24, 'member')
    let handle = base
    for (let i = 2; taken.has(handle); i++) handle = `${base}-${i}`
    taken.add(handle)
    byHandle.set(handle, m.userId)
  }
  return byHandle
}

/** The handles mentioned in a text, each once, in order. */
export function mentionedHandles(text: string): string[] {
  return [...new Set([...text.matchAll(MENTION)].map((m) => m[2] ?? ''))].filter(Boolean)
}

/** The handles mentioned in `after` and not already in `before`: only new mentions notify. */
export const newMentions = (before: string, after: string) => {
  const old = new Set(mentionedHandles(before))
  return mentionedHandles(after).filter((h) => !old.has(h))
}
