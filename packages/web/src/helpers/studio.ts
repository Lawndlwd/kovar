import { ApiError } from '../api'
import { t, language } from '../i18n/t'
import type { Person } from '../types/people'
import type {
  AccessRole,
  Channel,
  Member,
  PieceEvent,
  PieceSummary,
  SeriesInput,
  Stage,
  StageKind,
  StudioAgent,
  StudioData,
} from '../types/studio'
import { FEATURES } from './features'

/** What someone does in a studio; mirrors the API's role matrix (api/src/studio/access.ts). */
export type StudioAction = 'read' | 'comment' | 'review' | 'make' | 'post' | 'numbers' | 'configure' | 'members'

export const ALLOWED: Record<AccessRole, readonly StudioAction[]> = {
  owner: ['read', 'comment', 'review', 'make', 'post', 'numbers', 'configure', 'members'],
  producer: ['read', 'comment', 'review', 'make', 'post', 'numbers', 'configure'],
  reviewer: ['read', 'comment', 'review'],
  viewer: ['read', 'comment'],
  agent: ['read', 'comment', 'make', 'numbers'],
  reader: ['read'],
}

export const canDo = (role: AccessRole, action: StudioAction) => ALLOWED[role].includes(action)

/** What each action means, for the Roles page. */
export const ROLE_LABEL: Record<AccessRole, string> = {
  owner: t('helpers.studio.role.owner'),
  producer: t('helpers.studio.role.producer'),
  reviewer: t('helpers.studio.role.reviewer'),
  viewer: t('helpers.studio.role.viewer'),
  agent: t('helpers.studio.role.agent'),
  reader: t('helpers.studio.role.reader'),
}

/** Platforms offered when setting up a channel (KOVAR_PLATFORMS); any other name can be typed. */
export const PLATFORMS = FEATURES.platforms

const PLATFORM_LABEL: Record<string, string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  facebook: 'Facebook',
  x: 'X',
  threads: 'Threads',
  linkedin: 'LinkedIn',
  podcast: t('helpers.studio.platform.podcast'),
  blog: t('helpers.studio.platform.blog'),
}

export const platformLabel = (p: string) => PLATFORM_LABEL[p] ?? p

export const STAGE_KIND_LABEL: Record<StageKind, string> = {
  idea: t('helpers.studio.stageKind.idea'),
  make: t('helpers.studio.stageKind.make'),
  post: t('helpers.studio.stageKind.post'),
  live: t('helpers.studio.stageKind.live'),
}

/** The kinds of work a new studio can start with, each with a series that fits it. */
export const KINDS: Array<{ id: string; name: string; desc: string; series: SeriesInput }> = [
  {
    id: 'video',
    name: t('helpers.studio.videos'),
    desc: t('helpers.studio.shortsReelsLongVideos'),
    series: {
      key: 'VID',
      name: t('helpers.studio.videos'),
      format: 'video',
      pages: [
        { name: t('helpers.studio.brief'), body: t('helpers.studio.templates.videoBrief') },
        { name: t('helpers.studio.script'), body: t('helpers.studio.templates.videoScript') },
      ],
    },
  },
  {
    id: 'carousel',
    name: t('helpers.studio.imagesCarousels'),
    desc: t('helpers.studio.postsCarouselsThumbnails'),
    series: {
      key: 'CAR',
      name: t('helpers.studio.carousels'),
      format: 'carousel',
      pages: [
        { name: t('helpers.studio.brief'), body: t('helpers.studio.templates.carouselBrief') },
        { name: t('helpers.studio.slides'), body: '1. \n2. \n3. \n' },
      ],
    },
  },
  {
    id: 'audio',
    name: t('helpers.studio.audio'),
    desc: t('helpers.studio.podcastsVoiceNotes'),
    series: {
      key: 'POD',
      name: t('helpers.studio.episodes'),
      format: 'audio',
      pages: [
        { name: t('helpers.studio.brief'), body: t('helpers.studio.templates.audioBrief') },
        { name: t('helpers.studio.showNotes'), body: '' },
      ],
    },
  },
  {
    id: 'text',
    name: t('helpers.studio.text'),
    desc: t('helpers.studio.threadsNewslettersArticles'),
    series: {
      key: 'TXT',
      name: t('common.posts'),
      format: 'text',
      pages: [{ name: t('helpers.studio.draft'), body: t('helpers.studio.templates.draft') }],
    },
  },
]

/** A running number as the channel writes it: "CASE #{n}" → "CASE #12". */
export const counterPreview = (counter: string | null | undefined, n: number) =>
  counter?.includes('{n}') ? counter.replace('{n}', String(n)) : ''

/** People the page editor can mention: the studio's members (by handle), then kovar's AI and its agents. */
export function mentionPeople(members: Member[], agents: StudioAgent[] = []): Person[] {
  return [
    ...members.map((m) => ({ id: m.handle, name: m.name, account: true })),
    ...(FEATURES.ai ? [{ id: 'ai', name: t('common.ai'), builtin: true }] : []),
    ...agents.map((a) => ({ id: a.handle, name: a.name, builtin: true })),
  ]
}

/** A member's name, or how an agent or a removed member reads. */
export function nameOf(members: Member[], userId: string | null): string {
  if (!userId) return t('helpers.studio.someone')
  const m = members.find((x) => x.userId === userId)
  if (m) return m.name
  if (userId === 'ai') return t('common.ai')
  return userId
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')

/** One line of a piece's activity. */
export function eventLine(e: PieceEvent, members: Member[]): string {
  const who = nameOf(members, e.userId)
  switch (e.kind) {
    case 'created':
      return t('helpers.studio.event.created', { who })
    case 'comment':
      return t('helpers.studio.event.comment', { who, text: e.text })
    case 'approved':
      return t('helpers.studio.event.approved', { who, stage: str(e.data.stage) })
    case 'sent-back':
      return t('helpers.studio.event.sentBack', { who, stage: str(e.data.to), text: e.text })
    case 'stage':
      return t('helpers.studio.event.stage', { who, stage: str(e.data.stage) })
    case 'number':
      return t('helpers.studio.event.number', {
        number: typeof e.data.number === 'number' ? e.data.number : '',
        channel: str(e.data.channel),
      })
    case 'posted':
      return t('helpers.studio.event.posted', { who })
    case 'dropped':
      return e.text
        ? t('helpers.studio.event.droppedWhy', { who, text: e.text })
        : t('helpers.studio.event.dropped', { who })
    case 'restored':
      return t('helpers.studio.event.restored', { who })
    default:
      return e.kind satisfies never
  }
}

/** The stages a piece can be sent back to from `here`: this one and earlier ones. */
export const backTargets = (stages: Stage[], here: Stage) => stages.filter((s) => s.position <= here.position)

/** Pieces as a board shows them: per stage, newest change first; dropped ones only with `withDropped`. */
export function byStage(pieces: PieceSummary[], stages: Stage[], withDropped = false): Map<string, PieceSummary[]> {
  const out = new Map<string, PieceSummary[]>(stages.map((s) => [s.id, []]))
  for (const p of pieces.toSorted((a, b) => b.updatedAt - a.updatedAt))
    if (withDropped || !p.dropped) out.get(p.stageId)?.push(p)
  return out
}

/** Refused (403): not a member of the studio yet, or a piece in a channel your role leaves out. */
export const isForbidden = (err: unknown): err is ApiError => err instanceof ApiError && err.status === 403

/** "CASE #14": a channel's next running number, or null when it doesn't count its pieces. */
export const nextNumberLabel = (c: Pick<Channel, 'counter' | 'nextNumber'>) =>
  c.counter ? c.counter.replace('{n}', String(c.nextNumber)) : null

/** A channel in two or three letters ("EN"): its language code, else the start of its name. */
export function channelShort(c: Pick<Channel, 'name' | 'language'>): string {
  const lang = c.language.trim()
  return (/^[a-z]{2,3}$/i.test(lang) ? lang : c.name.slice(0, 2)).toLocaleUpperCase(language)
}

/** A live piece of the series with this title already (the server refuses a second one). */
export const sameTitle = (pieces: PieceSummary[], seriesId: string, title: string) =>
  title.trim()
    ? pieces.find(
        (p) => !p.dropped && p.seriesId === seriesId && p.title.trim().toLowerCase() === title.trim().toLowerCase(),
      )
    : undefined

/** The name of the stage `id` in the studio's pipeline, or '' when unknown. */
export const stageNameOf = (studio: Pick<StudioData, 'stages'>, id: string | null | undefined) =>
  studio.stages.find((s) => s.id === id)?.name ?? ''

/** "Video" for video: a format as a label. */
export const formatLabel = (format: string) => `${format.charAt(0).toLocaleUpperCase(language)}${format.slice(1)}`
