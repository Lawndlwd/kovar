import { mentionParts } from '../helpers/mentions'
import type { Person } from '../types/people'

/** Plain text with `@handle` of known `people` shown as chips (the page editor's look). */
export function MentionText({ text, people }: { text: string; people: Person[] }) {
  const names = new Map(people.map((p) => [p.id, p.name]))
  return (
    <>
      {mentionParts(text, new Set(names.keys())).map((part, i) =>
        part.handle ? (
          // oxlint-disable-next-line react/no-array-index-key -- the parts of one fixed text, never reordered
          <span key={i} className="mention" title={names.get(part.handle)}>
            {part.text}
          </span>
        ) : (
          part.text
        ),
      )}
    </>
  )
}
