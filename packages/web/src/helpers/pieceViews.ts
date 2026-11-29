import { z } from 'zod'

import { t, language } from '../i18n/t'
import type { PieceSummary, StudioData } from '../types/studio'

/** Which pieces a view keeps: by channel, format, stage, or only those waiting for a review. */
export type PieceFilter = { channel?: string; format?: string; stage?: string; review?: boolean }

/** A tab above the pieces: kovar's own (all, to approve, a channel, a format) or one someone saved. */
export type PieceView = { id: string; name: string; filter: PieceFilter; custom?: boolean }

/** Waiting for someone to approve it or send it back (a first version, or a new one since). */
const needsReview = (p: PieceSummary) => p.approval === 'waiting' || p.approval === 'new-version'

export function matches(p: PieceSummary, f: PieceFilter): boolean {
  if (f.channel !== undefined && (p.channelId ?? '') !== f.channel) return false
  if (f.format !== undefined && p.format !== f.format) return false
  if (f.stage !== undefined && p.stageId !== f.stage) return false
  if (f.review && !needsReview(p)) return false
  return true
}

/** How many of the filter's conditions are on (the Filter button's count). */
export const filterCount = (f: PieceFilter) =>
  [f.channel, f.format, f.stage].filter((x) => x !== undefined).length + (f.review ? 1 : 0)

const PLURAL: Record<string, string> = {
  video: t('helpers.pieceViews.format.video'),
  image: t('helpers.pieceViews.format.image'),
  carousel: t('helpers.pieceViews.format.carousel'),
  audio: t('helpers.pieceViews.format.audio'),
  text: t('common.posts'),
}

/** "Carousels" for carousel: a format as a view's name. */
export const formatPlural = (format: string) =>
  PLURAL[format] ?? `${format.charAt(0).toLocaleUpperCase(language)}${format.slice(1)}s`

/**
 * kovar's own views: every piece, those waiting for a review, each channel (when there are several),
 * and each format other than video that the studio makes.
 */
export function builtInViews(studio: StudioData, pieces: PieceSummary[]): PieceView[] {
  const views: PieceView[] = [
    { id: 'all', name: t('helpers.pieceViews.allPieces'), filter: {} },
    { id: 'review', name: t('helpers.pieceViews.toApprove'), filter: { review: true } },
  ]
  if (studio.channels.length > 1)
    for (const c of studio.channels)
      views.push({
        id: `channel:${c.id}`,
        name: t('helpers.pieceViews.nameChannel', { name: c.name }),
        filter: { channel: c.id },
      })
  const formats = [...new Set(pieces.map((p) => p.format))].filter((f) => f !== 'video').toSorted()
  for (const f of formats) views.push({ id: `format:${f}`, name: formatPlural(f), filter: { format: f } })
  return views
}

const Saved = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    filter: z.object({
      channel: z.string().optional(),
      format: z.string().optional(),
      stage: z.string().optional(),
      review: z.boolean().optional(),
    }),
  }),
)

/** Views someone saved (kept in this browser as JSON), or none when there are none or they don't read. */
export function readSavedViews(json: string): PieceView[] {
  try {
    const parsed = Saved.safeParse(JSON.parse(json))
    return parsed.success ? parsed.data.map((v) => cleanView(v)) : []
  } catch {
    return []
  }
}

/** A saved view; zod's optional fields come back as `key: undefined`, a filter only carries the keys set. */
function cleanView(v: z.infer<typeof Saved>[number]): PieceView {
  const filter: PieceFilter = {}
  if (v.filter.channel !== undefined) filter.channel = v.filter.channel
  if (v.filter.format !== undefined) filter.format = v.filter.format
  if (v.filter.stage !== undefined) filter.stage = v.filter.stage
  if (v.filter.review) filter.review = true
  return { id: v.id, name: v.name, filter, custom: true }
}

/** The filter in the page's address (?channel=…&format=…&stage=…&review=1). */
export function filterFromParams(q: URLSearchParams): PieceFilter {
  const f: PieceFilter = {}
  const channel = q.get('channel')
  const format = q.get('format')
  const stage = q.get('stage')
  if (channel !== null) f.channel = channel
  if (format !== null) f.format = format
  if (stage !== null) f.stage = stage
  if (q.get('review') === '1') f.review = true
  return f
}

/** The address changes that show `f` (null removes a key). */
export const filterParams = (f: PieceFilter): Record<string, string | null> => ({
  channel: f.channel ?? null,
  format: f.format ?? null,
  stage: f.stage ?? null,
  review: f.review ? '1' : null,
})

/** The view whose filter is exactly `f`, if any. */
export const viewOf = (views: PieceView[], f: PieceFilter) =>
  views.find((v) => JSON.stringify(sorted(v.filter)) === JSON.stringify(sorted(f)))

const sorted = (f: PieceFilter) => Object.fromEntries(Object.entries(f).toSorted(([a], [b]) => a.localeCompare(b)))
