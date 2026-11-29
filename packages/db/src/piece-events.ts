/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { jsonObject, newId } from './json.js'
import type { PieceEvent, PieceEventKind } from './studio-types.js'

type EventRow = {
  id: string
  piece_id: string
  kind: string
  user_id: string
  text: string
  video_at: number | null
  data: string
  created_at: number
}

const KINDS: readonly PieceEventKind[] = [
  'created',
  'comment',
  'approved',
  'sent-back',
  'stage',
  'number',
  'posted',
  'dropped',
  'restored',
]

const toEvent = (r: EventRow): PieceEvent => ({
  id: r.id,
  pieceId: r.piece_id,
  kind: KINDS.find((k) => k === r.kind) ?? 'comment',
  userId: r.user_id,
  text: r.text,
  videoAt: r.video_at,
  data: jsonObject(r.data),
  createdAt: r.created_at,
})

/** A piece's activity: comments and everything that happened to it, oldest first. */
export class EventStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  add(
    pieceId: string,
    kind: PieceEventKind,
    userId: string,
    text = '',
    data: Record<string, unknown> = {},
    videoAt?: number,
  ): PieceEvent {
    const e: PieceEvent = {
      id: newId(),
      pieceId,
      kind,
      userId,
      text,
      videoAt: videoAt ?? null,
      data,
      createdAt: this.now(),
    }
    this.db
      .prepare(
        'INSERT INTO piece_events (id, piece_id, kind, user_id, text, video_at, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(e.id, pieceId, kind, userId, text, e.videoAt, JSON.stringify(data), e.createdAt)
    return e
  }

  forPiece(pieceId: string): PieceEvent[] {
    return (
      this.db
        .prepare('SELECT * FROM piece_events WHERE piece_id = ? ORDER BY created_at, rowid')
        .all(pieceId) as EventRow[]
    ).map(toEvent)
  }

  get(id: string): PieceEvent | undefined {
    const r = this.db.prepare('SELECT * FROM piece_events WHERE id = ?').get(id) as EventRow | undefined
    return r ? toEvent(r) : undefined
  }

  /** Removes a comment (only comments can be removed; history stays). */
  removeComment(id: string): boolean {
    return Number(this.db.prepare("DELETE FROM piece_events WHERE id = ? AND kind = 'comment'").run(id).changes) > 0
  }
}
