import { language, t } from '../i18n/t'
import type { PostNumbers, PostStats } from '../types/studio'
import { ymd } from './dates'
import { FEATURES } from './features'

/** When numbers are read after a post went live, in hours (the server uses the same). */
export const CHECKPOINTS = FEATURES.checkpoints

const CHECKPOINT_LABEL: Record<number, string> = {
  24: t('helpers.studioStats.checkpoint24'),
  72: t('helpers.studioStats.checkpoint72'),
  168: t('helpers.studioStats.checkpoint168'),
}

/** A checkpoint as people say it: "24 h", "3 days", "7 days", else "{hours} h". */
export const checkpointLabel = (hours: number) => CHECKPOINT_LABEL[hours] ?? t('helpers.studioStats.hours', { hours })

/** Every checkpoint in one phrase: "24 h, 3 days and 7 days". */
export const checkpointList = () =>
  new Intl.ListFormat(language, { type: 'conjunction' }).format(CHECKPOINTS.map(checkpointLabel))

/** The furthest checkpoint read so far. */
const latest = (numbers: PostNumbers[]) => numbers.toSorted((a, b) => b.hours - a.hours)[0]

/** A post's views at its latest checkpoint (0 when none yet). */
export const viewsOf = (p: Pick<PostStats, 'numbers'>) => latest(p.numbers)?.views ?? 0

/** Live posts that went live on each day. */
export function postsPerDay(stats: PostStats[], days: string[]): number[] {
  return days.map(
    (d) => stats.filter((p) => p.state === 'live' && p.postedAt && ymd(new Date(p.postedAt)) === d).length,
  )
}
