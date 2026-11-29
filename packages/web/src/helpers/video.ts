/** Where a pointer at `x` falls on a track from `left` that is `width` wide, as 0…1. */
export const fractionAt = (x: number, left: number, width: number) =>
  width > 0 ? Math.min(1, Math.max(0, (x - left) / width)) : 0

/** The speeds the player steps through, starting at normal. */
const RATES = [1, 1.5, 2, 0.5]

/** The speed after `rate` (back to 1× after the last). */
export const nextRate = (rate: number) => RATES[(RATES.indexOf(rate) + 1) % RATES.length] ?? 1

/** "1.5×" */
export const rateLabel = (rate: number) => `${rate}×`

/** Where a key moves the playhead on the timeline (← → a second, with Shift five; Home, End), or null. */
export function keySeek(key: string, shift: boolean, time: number, duration: number): number | null {
  const step = shift ? 5 : 1
  const to =
    key === 'ArrowLeft'
      ? time - step
      : key === 'ArrowRight'
        ? time + step
        : key === 'Home'
          ? 0
          : key === 'End'
            ? duration
            : null
  return to === null ? null : Math.min(duration, Math.max(0, to))
}
