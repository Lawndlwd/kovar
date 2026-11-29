import { t } from '../i18n/t'
import type { Channel, PieceSummary, Sprint } from '../types/studio'
import { ymd } from './dates'

/** The day a piece sits on in the calendar: its post date, else the day it first went live. */
export function pieceDay(p: PieceSummary): string | null {
  if (p.postAt) return p.postAt.slice(0, 10)
  const first = p.posts
    .map((x) => x.postedAt)
    .filter((n): n is number => n !== null)
    .toSorted((a, b) => a - b)[0]
  return first === undefined ? null : ymd(new Date(first))
}

/** "18:00" when the post date has a time. */
export const pieceTime = (p: PieceSummary) => (p.postAt?.includes('T') ? p.postAt.slice(11, 16) : '')

/** Live on every platform it has. */
export const isLive = (p: PieceSummary) => p.posts.length > 0 && p.posts.every((x) => x.state === 'live')

/** The pieces on each day ("YYYY-MM-DD"), by time, dropped ones left out. */
export function piecesByDay(pieces: PieceSummary[]): Map<string, PieceSummary[]> {
  const out = new Map<string, PieceSummary[]>()
  for (const p of pieces) {
    const day = pieceDay(p)
    if (!day || p.dropped) continue
    const list = out.get(day) ?? []
    list.push(p)
    out.set(day, list)
  }
  for (const list of out.values()) list.sort((a, b) => pieceTime(a).localeCompare(pieceTime(b)))
  return out
}

/** Posts a day a channel aims for at least (0: no goal). */
export const perDay = (c: Pick<Channel, 'perDayMin' | 'perDayMax'>) =>
  c.perDayMin !== null && c.perDayMin > 0 ? c.perDayMin : (c.perDayMax ?? 0)

/** "3 a day", "1–2 a day", or '' with no goal. */
export function dayGoal(c: Pick<Channel, 'perDayMin' | 'perDayMax'>): string {
  const { perDayMin: min, perDayMax: max } = c
  if (!min && !max) return ''
  if (min && max && max !== min) return t('helpers.studioPlan.rangeADay', { min, max })
  return t('helpers.studioPlan.aDay', { n: min !== null && min > 0 ? min : (max ?? '') })
}

/** Days from `a` to `b`, both included ("YYYY-MM-DD"). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000) + 1
}

type SprintPhase = 'past' | 'now' | 'next'

/** Where a sprint stands on `today`: its phase, which day of how many, and days left. */
export function sprintClock(s: Pick<Sprint, 'starts' | 'ends'>, today: string) {
  const total = daysBetween(s.starts, s.ends)
  const phase: SprintPhase = today < s.starts ? 'next' : today > s.ends ? 'past' : 'now'
  const day = phase === 'now' ? daysBetween(s.starts, today) : phase === 'past' ? total : 0
  return { phase, day, total, left: total - day }
}

/** The sprint to open first: the running one, else the next, else the last. */
export function currentSprint(sprints: Sprint[], today: string): Sprint | undefined {
  return (
    sprints.find((s) => sprintClock(s, today).phase === 'now') ??
    sprints.find((s) => sprintClock(s, today).phase === 'next') ??
    sprints.at(-1)
  )
}

/** Pieces that first went live between two days (both included). */
export function postedBetween(pieces: PieceSummary[], starts: string, ends: string): number {
  return pieces.filter((p) => {
    const first = p.posts
      .map((x) => x.postedAt)
      .filter((n): n is number => n !== null)
      .toSorted((a, b) => a - b)[0]
    if (first === undefined) return false
    const day = ymd(new Date(first))
    return day >= starts && day <= ends
  }).length
}

/** How many posts the channels' daily goals add up to over `days` (their minimum), or null with no goal. */
export function postTarget(channels: Channel[], days: number): number | null {
  const per = channels.reduce((n, c) => n + perDay(c), 0)
  return per ? per * days : null
}

/** The last typed progress, if any. */
export const lastCount = (s: Pick<Sprint, 'counts'>) => s.counts.at(-1)

/**
 * What ending a sprint moves: the ticked unfinished pieces to the next sprint (or none), the unticked
 * ones out of any sprint. Empty moves are left out.
 */
export function sprintEndMoves(
  unfinished: string[],
  picked: string[],
  to: string | null,
): Array<{ to: string | null; ids: string[] }> {
  const ticked = unfinished.filter((id) => picked.includes(id))
  const left = unfinished.filter((id) => !picked.includes(id))
  return [
    { to, ids: ticked },
    { to: null, ids: left },
  ].filter((m) => m.ids.length > 0)
}
