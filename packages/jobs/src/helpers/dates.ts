import { readSettings } from '../settings.js'

// Local wall-clock times are strings without a timezone: "YYYY-MM-DD" (a day) or "YYYY-MM-DDTHH:MM".
// Arithmetic treats them as UTC so DST never shifts them.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export function defaultTimezone(): string {
  return readSettings().timezone ?? (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
}

const isDate = (s: string) => DATE_RE.test(s)
const asUtc = (s: string) => new Date(`${isDate(s) ? `${s}T00:00` : s.slice(0, 16)}:00Z`)

export function addMinutes(stamp: string, minutes: number): string {
  return new Date(asUtc(stamp).getTime() + minutes * 60_000).toISOString().slice(0, 16)
}

export function addDays(date: string, days: number): string {
  return new Date(asUtc(date).getTime() + days * 86_400_000).toISOString().slice(0, 10)
}

/** A moment as local wall-clock YYYY-MM-DDTHH:MM in `timeZone` (default: the scheduler's). */
export function localStamp(date = new Date(), timeZone = defaultTimezone()): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}
