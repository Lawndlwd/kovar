import { t, language } from '../i18n/t'
import type { Channel, PieceSummary, Stage } from '../types/studio'
import { ymd } from './dates'
import { formatNumber } from './format'
import { whenLabel } from './pieceCard'

/** A group of rows in the pieces table: what waits for a review first, then each stage in order. */
export type TableGroup = { id: string; name: string; rows: PieceSummary[] }

const waitsForReview = (p: PieceSummary) => p.approval === 'waiting' || p.approval === 'new-version'

export function tableGroups(pieces: PieceSummary[], stages: Stage[], withDropped: boolean): TableGroup[] {
  const shown = pieces.filter((p) => withDropped || !p.dropped).toSorted((a, b) => b.updatedAt - a.updatedAt)
  const review = shown.filter(waitsForReview)
  const groups: TableGroup[] = [{ id: 'review', name: t('helpers.pieceTable.toApprove'), rows: review }]
  for (const s of stages)
    groups.push({
      id: s.id,
      name: s.name.toLocaleUpperCase(language),
      rows: shown.filter((p) => p.stageId === s.id && !waitsForReview(p)),
    })
  return groups.filter((g) => g.rows.length > 0)
}

/** Where a piece stands with review: waits (for you), sent back, approved (past a review stage), or nothing. */
export function reviewLabel(p: PieceSummary, stages: Stage[], canReview: boolean): { label: string; bad: boolean } {
  if (waitsForReview(p))
    return canReview
      ? { label: t('helpers.pieceTable.waitsForYou'), bad: true }
      : { label: t('helpers.pieceTable.inReview'), bad: false }
  if (p.approval === 'sent-back') return { label: t('helpers.pieceTable.sentBack'), bad: false }
  const at = stages.find((s) => s.id === p.stageId)?.position ?? -1
  const firstReview = stages.find((s) => s.review)?.position
  if (firstReview !== undefined && at > firstReview) return { label: t('helpers.pieceTable.approved'), bad: false }
  return { label: '—', bad: false }
}

/** When it went out (its first post) or is set to: "THU 12:00", "TODAY 18:00"; "—" for neither. */
export function postAtLabel(p: PieceSummary, now: Date): string {
  const first = p.posts
    .map((x) => x.postedAt)
    .filter((n): n is number => n !== null)
    .toSorted((a, b) => a - b)[0]
  if (first !== undefined) {
    const d = new Date(first)
    return whenLabel(
      `${ymd(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
      now,
    )
  }
  return p.postAt ? whenLabel(p.postAt, now) : '—'
}

/** One mark per platform, in the channel's order: ● live, ○ to post, ✕ failed; "—" before any post. */
export function platformDots(p: PieceSummary, channel: Pick<Channel, 'platforms'> | undefined): string {
  if (p.posts.length === 0) return '—'
  const order = channel?.platforms ?? p.posts.map((x) => x.platform)
  return order
    .map((platform) => {
      const post = p.posts.find((x) => x.platform === platform)
      if (!post) return null
      return post.state === 'live' ? '●' : post.state === 'todo' ? '○' : '✕'
    })
    .filter((x) => x !== null)
    .join(' ')
}

/** 12400 → "12,400"; null → "—". */
export const tableNumber = (n: number | null) => (n === null ? '—' : formatNumber(n))
