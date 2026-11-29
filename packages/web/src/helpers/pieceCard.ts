import { t, language } from '../i18n/t'
import type { PieceSummary, Stage } from '../types/studio'
import { MONTHS_SHORT, WEEKDAYS_SHORT } from './dates'
import { platformLabel } from './studio'

const SHORT: Record<string, string> = {
  youtube: 'YT',
  tiktok: 'TT',
  instagram: 'IG',
  facebook: 'FB',
  x: 'X',
  threads: 'TH',
  linkedin: 'IN',
  podcast: 'POD',
  blog: 'BLOG',
}

/** "YT" for youtube: a platform on a card's chip. */
export const platformShort = (p: string) => SHORT[p] ?? p.slice(0, 3).toLocaleUpperCase(language)

/** 12400 → "12.4K", 3100 → "3.1K", 980 → "980". */
export function compactNumber(n: number): string {
  if (n >= 1_000_000) return `${trim(n / 1_000_000)}M`
  if (n >= 1000) return `${trim(n / 1000)}K`
  return String(n)
}
const trim = (x: number) => (x >= 100 ? Math.round(x).toString() : x.toFixed(1).replace(/\.0$/, ''))

/** When a piece is set to go out, as a card says it: "TODAY 18:00", "TOMORROW", "TUE 18:00", "4 DEC". */
export function whenLabel(postAt: string, now: Date): string {
  const [day = '', time] = postAt.replace('T', ' ').split(' ')
  const [y, m, d] = day.split('-').map(Number)
  if (!y || !m || !d) return postAt
  const at = new Date(y, m - 1, d)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.round((at.getTime() - today.getTime()) / 86_400_000)
  const hm = time ? ` ${time.slice(0, 5)}` : ''
  if (days === 0) return `${t('helpers.pieceCard.today')}${hm}`
  if (days === 1) return `${t('helpers.pieceCard.tomorrow')}${hm}`
  if (days === -1) return `${t('helpers.pieceCard.yesterday')}${hm}`
  if (days > 1 && days < 7) return `${(WEEKDAYS_SHORT[at.getDay()] ?? '').toLocaleUpperCase(language)}${hm}`
  return `${d} ${(MONTHS_SHORT[m - 1] ?? '').toLocaleUpperCase(language)}${hm}`
}

/** The tag on a card that says what it waits for, red when it waits for you. */
export type CardFlag = { label: string; bad: boolean }

export function cardFlag(p: PieceSummary, canReview: boolean): CardFlag | null {
  if (p.dropped) return { label: t('helpers.pieceCard.dropped'), bad: false }
  if (p.approval === 'waiting')
    return canReview
      ? { label: t('helpers.pieceCard.waitsForYou'), bad: true }
      : { label: t('helpers.pieceCard.inReview'), bad: false }
  if (p.approval === 'new-version')
    return canReview
      ? { label: t('helpers.pieceCard.newVersion'), bad: true }
      : { label: t('helpers.pieceCard.inReview'), bad: false }
  if (p.approval === 'sent-back') return { label: t('helpers.pieceCard.sentBack'), bad: false }
  return null
}

/** The grey tag: when it goes out (ready to post) or how it did (live). */
export function cardWhen(p: PieceSummary, stage: Stage | undefined, now: Date): string | null {
  if (stage?.kind === 'live')
    return p.views !== null ? t('helpers.pieceCard.views24h', { views: compactNumber(p.views) }) : null
  return p.postAt ? whenLabel(p.postAt, now) : null
}

/** A platform the piece goes out on, and where it stands there. */
export type PlatformChip = { platform: string; short: string; state: 'todo' | 'live' | 'failed'; title: string }

/** Its posts in the channel's platform order (YT · TT · IG as the channel lists them). */
export function platformChips(p: PieceSummary, order: string[] = []): PlatformChip[] {
  const rank = (x: string) => (order.includes(x) ? order.indexOf(x) : order.length)
  return p.posts
    .toSorted((a, b) => rank(a.platform) - rank(b.platform))
    .map((post) => {
      const state = post.state === 'live' ? 'live' : post.state === 'todo' ? 'todo' : 'failed'
      const platform = platformLabel(post.platform)
      return {
        platform: post.platform,
        short: platformShort(post.platform),
        state,
        title:
          state === 'live'
            ? t('helpers.pieceCard.platformLive', { platform })
            : state === 'todo'
              ? t('helpers.pieceCard.platformToPost', { platform })
              : t('helpers.pieceCard.platformFailed', { platform }),
      }
    })
}
