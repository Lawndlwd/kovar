import type { Notification, Piece, Post, PostNumbers, Stage, StudioConfig, StudioFile } from '@kovar/db'

import { type AccessRole, can } from './access.js'

/** Where a piece in a review stage stands: waiting for a decision, sent back, or sent back and changed since. */
type Approval = 'none' | 'waiting' | 'sent-back' | 'new-version'

export type PieceSummary = {
  id: string
  key: string
  title: string
  seriesId: string
  /** The series' format: video, image, carousel… */
  format: string
  channelId: string | null
  stageId: string
  number: number | null
  /** The running number as the channel writes it ("CASE #13"), when it has one. */
  numberLabel: string | null
  approval: Approval
  posts: Array<{ platform: string; state: Post['state']; postedAt: number | null }>
  postAt: string | null
  sprintId: string | null
  dropped: boolean
  /** Its first video or image, shown on its card. */
  cover: { id: string; kind: 'video' | 'image' } | null
  /** Views and follows a day after posting, over its live posts (the latest read when there's no 24 h one yet). */
  views: number | null
  follows: number | null
  createdAt: number
  updatedAt: number
}

/** A file as callers see it: where its bytes sit (the bucket key, or the path on disk) stays on the server. */
export type FileView = Omit<StudioFile, 'key'>

export const fileView = ({ key: _key, ...file }: StudioFile): FileView => file

/** What the list adds to each piece: its files and its posts' numbers (left out: no cover, no views). */
type Extra = { files?: StudioFile[]; numbers?: PostNumbers[] }

function coverOf(pieceId: string, files: StudioFile[]): PieceSummary['cover'] {
  const f = files.find((x) => x.pieceId === pieceId && x.state === 'ready' && /^(video|image)\//.test(x.mime))
  return f ? { id: f.id, kind: f.mime.startsWith('video/') ? 'video' : 'image' } : null
}

function totalOf(postIds: string[], numbers: PostNumbers[], what: 'views' | 'follows'): number | null {
  let total: number | null = null
  for (const id of postIds) {
    const reads = numbers.filter((n) => n.postId === id && n[what] !== null)
    const read = reads.find((n) => n.hours === 24) ?? reads.at(-1)
    const v = read?.[what]
    if (v != null) total = (total ?? 0) + v
  }
  return total
}

function approvalOf(piece: Piece, stage: Stage | undefined): Approval {
  if (!stage?.review) return 'none'
  if (piece.decision !== 'sent-back') return 'waiting'
  return piece.decidedAt !== null && piece.updatedAt > piece.decidedAt ? 'new-version' : 'sent-back'
}

export function summarize(piece: Piece, config: StudioConfig, posts: Post[], extra: Extra = {}): PieceSummary {
  const mine = posts.filter((p) => p.pieceId === piece.id)
  const live = mine.filter((p) => p.state === 'live').map((p) => p.id)
  const series = config.series.find((s) => s.id === piece.seriesId)
  const channel = config.channels.find((c) => c.id === piece.channelId)
  const stage = config.stages.find((s) => s.id === piece.stageId)
  return {
    id: piece.id,
    key: `${series?.key ?? '?'}-${piece.seq}`,
    title: piece.title,
    seriesId: piece.seriesId,
    format: series?.format ?? 'video',
    channelId: piece.channelId,
    stageId: piece.stageId,
    number: piece.number,
    numberLabel:
      piece.number !== null && channel?.counter ? channel.counter.replace('{n}', String(piece.number)) : null,
    approval: approvalOf(piece, stage),
    posts: mine.map((p) => ({ platform: p.platform, state: p.state, postedAt: p.postedAt })),
    postAt: piece.postAt,
    sprintId: piece.sprintId,
    dropped: piece.droppedAt !== null,
    cover: coverOf(piece.id, extra.files ?? []),
    views: totalOf(live, extra.numbers ?? [], 'views'),
    follows: totalOf(live, extra.numbers ?? [], 'follows'),
    createdAt: piece.createdAt,
    updatedAt: piece.updatedAt,
  }
}

type InboxKind = 'approve' | 'new-version' | 'post' | 'mention' | 'sent-back' | 'comment' | 'access'

export type InboxItem = {
  id: string
  kind: InboxKind
  pieceId: string | null
  key: string | null
  title: string
  text: string
  at: number
  /** Set for told items (mentions…), which are cleared by hand; computed ones leave once handled. */
  notificationId: string | null
}

/**
 * What waits for someone, newest first: decisions their role can make, posts to make, then what
 * they were told (mentions, comments). Decisions and posts leave by themselves once handled.
 */
export function inbox(pieces: PieceSummary[], role: AccessRole, notes: Notification[], stages: Stage[]): InboxItem[] {
  const items: InboxItem[] = []
  const stageName = (id: string) => stages.find((s) => s.id === id)?.name ?? ''
  for (const p of pieces) {
    if (p.dropped) continue
    if (can(role, 'review') && (p.approval === 'waiting' || p.approval === 'new-version'))
      items.push({
        id: `${p.approval}:${p.id}`,
        kind: p.approval === 'waiting' ? 'approve' : 'new-version',
        pieceId: p.id,
        key: p.key,
        title: p.title,
        text:
          p.approval === 'waiting' ? `${stageName(p.stageId)} waits for your OK` : `New version since you sent it back`,
        at: p.updatedAt,
        notificationId: null,
      })
    const todo = p.posts.filter((x) => x.state === 'todo').length
    if (can(role, 'post') && todo > 0)
      items.push({
        id: `post:${p.id}`,
        kind: 'post',
        pieceId: p.id,
        key: p.key,
        title: p.title,
        text: p.postAt
          ? `Post it · suggested ${p.postAt.replace('T', ' at ')}`
          : `Post it on ${todo} platform${todo === 1 ? '' : 's'}`,
        at: p.updatedAt,
        notificationId: null,
      })
  }
  for (const n of notes) {
    const p = pieces.find((x) => x.id === n.pieceId)
    items.push({
      id: `note:${n.id}`,
      kind: n.kind === 'mention' || n.kind === 'sent-back' || n.kind === 'access' ? n.kind : 'comment',
      pieceId: n.pieceId,
      key: p?.key ?? null,
      title: p?.title ?? '',
      text: n.text,
      at: n.createdAt,
      notificationId: n.id,
    })
  }
  return items.toSorted((a, b) => b.at - a.at)
}
