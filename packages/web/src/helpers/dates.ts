// Dates as the UI shows them: the app's own words for months and days (like the design, whatever the
// browser's date format), in the app's language.

import { t, timeLocale, language } from '../i18n/t'

export const pad2 = (n: number) => String(n).padStart(2, '0')

/** "2026-09-28" in local time. */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`

export const MONTHS = [
  t('helpers.dates.months.january'),
  t('helpers.dates.months.february'),
  t('helpers.dates.months.march'),
  t('helpers.dates.months.april'),
  t('helpers.dates.months.may'),
  t('helpers.dates.months.june'),
  t('helpers.dates.months.july'),
  t('helpers.dates.months.august'),
  t('helpers.dates.months.september'),
  t('helpers.dates.months.october'),
  t('helpers.dates.months.november'),
  t('helpers.dates.months.december'),
]
/** "Jan" … "Dec". */
export const MONTHS_SHORT = [
  t('helpers.dates.monthsShort.jan'),
  t('helpers.dates.monthsShort.feb'),
  t('helpers.dates.monthsShort.mar'),
  t('helpers.dates.monthsShort.apr'),
  t('helpers.dates.monthsShort.may'),
  t('helpers.dates.monthsShort.jun'),
  t('helpers.dates.monthsShort.jul'),
  t('helpers.dates.monthsShort.aug'),
  t('helpers.dates.monthsShort.sep'),
  t('helpers.dates.monthsShort.oct'),
  t('helpers.dates.monthsShort.nov'),
  t('helpers.dates.monthsShort.dec'),
]
/** "Sun" … "Sat": Sunday first, like `Date.getDay()`. */
export const WEEKDAYS_SHORT = [
  t('helpers.dates.weekdaysShort.sun'),
  t('helpers.dates.weekdaysShort.mon'),
  t('helpers.dates.weekdaysShort.tue'),
  t('helpers.dates.weekdaysShort.wed'),
  t('helpers.dates.weekdaysShort.thu'),
  t('helpers.dates.weekdaysShort.fri'),
  t('helpers.dates.weekdaysShort.sat'),
]
/** Monday first, for week grids. */
export const WEEKDAYS_MONDAY_FIRST = [...WEEKDAYS_SHORT.slice(1), ...WEEKDAYS_SHORT.slice(0, 1)]

export function startOfDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

/** Monday 00:00 of d's week. */
export function startOfWeek(d: Date): Date {
  const x = startOfDay(d)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export const sameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime()

export const hhmm = (d: Date) => d.toLocaleTimeString(timeLocale, { hour: '2-digit', minute: '2-digit' })

/** "Thu 24 Sep" */
export const dayLabel = (d: Date) => `${WEEKDAYS_SHORT[d.getDay()]} ${pad2(d.getDate())} ${MONTHS_SHORT[d.getMonth()]}`

export const weekdayShort = (d: Date) => WEEKDAYS_SHORT[d.getDay()]

/** "Now", "12 min ago", "1 h ago", "Yesterday", "Thu 24 Sep" */
export function ago(d: Date, now = new Date()): string {
  const mins = Math.round((now.getTime() - d.getTime()) / 60_000)
  if (mins < 1) return t('helpers.dates.now')
  if (mins < 60) return t('helpers.dates.minutesAgo', { minutes: mins })
  if (sameDay(d, now)) return t('helpers.dates.hoursAgo', { hours: Math.floor(mins / 60) })
  if (sameDay(d, addDays(now, -1))) return t('helpers.dates.yesterday')
  return dayLabel(d)
}

/** "Today 09:00", "Tomorrow 09:00", else "Thu 24 Sep 09:00". */
export const relativeDayTime = (d: Date, now = new Date()) =>
  sameDay(d, now)
    ? t('helpers.dates.todayAt', { time: hhmm(d) })
    : sameDay(d, addDays(now, 1))
      ? t('helpers.dates.tomorrowAt', { time: hhmm(d) })
      : `${dayLabel(d)} ${hhmm(d)}`

export function parseDateValue(v: string | undefined): { date: Date | null; time: string } {
  if (!v) return { date: null, time: '09:00' }
  const [d, hm] = v.split('T')
  const date = new Date(`${d}T00:00`)
  return { date: Number.isNaN(date.getTime()) ? null : date, time: hm?.slice(0, 5) || '09:00' }
}

export const sameYmd = (a: Date | null, b: Date) => !!a && ymd(a) === ymd(b)

export function formatDateValue(v: string | undefined, withYear = true): string {
  const { date, time } = parseDateValue(v)
  if (!date) return ''
  const day = `${dayLabel(date)}${withYear ? ` ${date.getFullYear()}` : ''}`
  return v?.includes('T') ? `${day} · ${time}` : day
}

const DEFAULT_TIMES = ['09:00', '12:00', '15:00', '18:00']

/** Quick-pick times for `day`. On `from`'s day, hourly slots from `from` rounded up to the half hour. */
export function timeSlots(day: Date, from?: Date): string[] {
  if (!from || startOfDay(day) > startOfDay(from)) return DEFAULT_TIMES
  if (!sameDay(day, from)) return []
  const out: string[] = []
  for (let m = Math.ceil((from.getHours() * 60 + from.getMinutes()) / 30) * 30; m < 24 * 60 && out.length < 4; m += 60)
    out.push(`${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`)
  return out
}

/** `day` at `time` ("HH:MM") falls before `from`'s minute. */
export function isPastTime(day: Date, time: string, from: Date): boolean {
  const floor = new Date(from)
  floor.setSeconds(0, 0)
  return new Date(`${ymd(day)}T${time}`) < floor
}

/** `time` on `day`, or the first slot still ahead of `from` when it has passed. */
export function notPastTime(day: Date, time: string, from?: Date): string {
  if (!from || !isPastTime(day, time, from)) return time
  return timeSlots(day, from)[0] ?? time
}

/** "MON 23": a day in a week grid's header. */
export const weekdayDay = (d: Date) =>
  `${(WEEKDAYS_SHORT[d.getDay()] ?? '').toLocaleUpperCase(language)} ${d.getDate()}`

/** "2026-11-15" → "NOV 15": a day on a chart's axis. */
export function monthDay(day: string): string {
  const [, m, d] = day.split('-').map(Number)
  return `${(MONTHS_SHORT[(m ?? 1) - 1] ?? '').toLocaleUpperCase(language)} ${d ?? ''}`
}
