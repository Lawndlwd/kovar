import { language } from '../i18n/t'
import type { Channel, PieceSummary, Series, Stage } from '../types/studio'
import { ymd } from './dates'
import { channelShort } from './studio'

/** When a piece first went live, or null. */
const firstPosted = (p: PieceSummary) =>
  p.posts
    .map((x) => x.postedAt)
    .filter((t): t is number => t !== null)
    .toSorted((a, b) => a - b)[0] ?? null

/** POSTED TODAY: pieces that first went live today, against the channels' daily targets. */
export function postedToday(pieces: PieceSummary[], channels: Channel[], today: Date) {
  const day = ymd(today)
  const per = channels.map((c) => {
    const done = pieces.filter((p) => {
      const t = firstPosted(p)
      return p.channelId === c.id && t !== null && ymd(new Date(t)) === day
    }).length
    return { channel: c, short: channelShort(c), done, target: c.perDayMax ?? c.perDayMin ?? 0 }
  })
  return {
    per,
    done: per.reduce((n, c) => n + c.done, 0),
    target: per.reduce((n, c) => n + c.target, 0),
    sub: per
      .filter((c) => c.target)
      .map((c) => `${c.short} ${c.done}/${c.target}`)
      .join(' · '),
  }
}

/** TO APPROVE: pieces waiting in a review stage, and how many in each ("2 SCRIPT · 1 FINAL CHECK"). */
export function toApprove(pieces: PieceSummary[], stages: Stage[]) {
  const waiting = pieces.filter((p) => !p.dropped && (p.approval === 'waiting' || p.approval === 'new-version'))
  const sub = stages
    .map((s) => ({ name: s.name.toLocaleUpperCase(language), n: waiting.filter((p) => p.stageId === s.id).length }))
    .filter((x) => x.n)
    .map((x) => `${x.n} ${x.name}`)
    .join(' · ')
  return { count: waiting.length, sub }
}

/** VIEWS · 24 H AVG over the last `n` pieces that have views. */
export function averageViews(pieces: PieceSummary[], n = 10): number | null {
  const withViews = pieces
    .filter((p) => p.views !== null && firstPosted(p) !== null)
    .toSorted((a, b) => (firstPosted(b) ?? 0) - (firstPosted(a) ?? 0))
    .slice(0, n)
  if (!withViews.length) return null
  return Math.round(withViews.reduce((s, p) => s + (p.views ?? 0), 0) / withViews.length)
}

/** Follows a day after posting, over pieces that first went live since `since`. */
export const followsSince = (pieces: PieceSummary[], since: number) =>
  pieces.filter((p) => (firstPosted(p) ?? 0) >= since).reduce((s, p) => s + (p.follows ?? 0), 0)

/** The days of the range, oldest first, as "YYYY-MM-DD". */
export function rangeDays(today: Date, days: number): string[] {
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1 - i))
    return ymd(d)
  })
}

/** Views at 24 h of a channel's pieces, by the day they first went live. */
export function viewsByDay(pieces: PieceSummary[], channelId: string, days: string[]): number[] {
  return days.map((day) =>
    pieces
      .filter((p) => {
        const t = firstPosted(p)
        return p.channelId === channelId && t !== null && ymd(new Date(t)) === day
      })
      .reduce((s, p) => s + (p.views ?? 0), 0),
  )
}

/** Top pieces by views at 24 h. */
export const topPieces = (pieces: PieceSummary[], n = 4) =>
  pieces
    .filter((p) => p.views !== null)
    .toSorted((a, b) => (b.views ?? 0) - (a.views ?? 0))
    .slice(0, n)

/** Per series: pieces live and their average views, the best first. */
export function bySeries(pieces: PieceSummary[], series: Series[]) {
  return series
    .map((s) => {
      const live = pieces.filter((p) => p.seriesId === s.id && p.views !== null)
      const avg = live.length ? Math.round(live.reduce((n, p) => n + (p.views ?? 0), 0) / live.length) : 0
      return { id: s.id, name: s.name, live: live.length, avg }
    })
    .filter((s) => s.live > 0)
    .toSorted((a, b) => b.avg - a.avg)
}
