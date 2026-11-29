/** How many tag colours there are (`.ctag.t0` … `.t7` in kovar.css). */
export const TAG_TONES = 8

/**
 * The colour a tag gets from its text, the same everywhere and every time: "TALLY" is always the same
 * colour, on a piece, a card, the table or the calendar. Case and spaces around it don't count.
 */
export function tagTone(text: string): number {
  let h = 2166136261
  for (const ch of text.trim().toLowerCase()) {
    h ^= ch.codePointAt(0) ?? 0
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) % TAG_TONES
}
