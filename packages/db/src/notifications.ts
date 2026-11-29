/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { newId } from './json.js'
import type { Notification, NotificationKind } from './studio-types.js'

type NotificationRow = {
  id: string
  user_id: string
  studio_id: string
  piece_id: string | null
  kind: string
  text: string
  by: string | null
  created_at: number
  done_at: number | null
}

const KINDS: readonly NotificationKind[] = ['mention', 'sent-back', 'comment', 'assigned', 'access']

const toNotification = (r: NotificationRow): Notification => ({
  id: r.id,
  userId: r.user_id,
  studioId: r.studio_id,
  pieceId: r.piece_id,
  kind: KINDS.find((k) => k === r.kind) ?? 'comment',
  text: r.text,
  by: r.by,
  createdAt: r.created_at,
  doneAt: r.done_at,
})

/** How long the same note for the same person and piece is folded into one Inbox item. */
const FOLD_MS = 60_000

/** Inbox items told to a person (mentions, comments on their pieces). What waits for a decision is computed, not stored. */
export class NotificationStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  /** Tells `userId` something; the same kind for the same piece within a minute updates the open item instead. */
  notify(input: {
    userId: string
    studioId: string
    pieceId: string | null
    kind: NotificationKind
    text: string
    by: string
  }): void {
    const now = this.now()
    const recent = this.db
      .prepare(
        `SELECT id FROM notifications WHERE user_id = ? AND kind = ? AND piece_id IS ? AND done_at IS NULL AND created_at > ?
         ORDER BY created_at DESC LIMIT 1`,
      )
      .get(input.userId, input.kind, input.pieceId, now - FOLD_MS) as { id: string } | undefined
    if (recent) {
      this.db.prepare('UPDATE notifications SET text = ?, created_at = ? WHERE id = ?').run(input.text, now, recent.id)
      return
    }
    this.db
      .prepare(
        'INSERT INTO notifications (id, user_id, studio_id, piece_id, kind, text, by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(newId(), input.userId, input.studioId, input.pieceId, input.kind, input.text, input.by, now)
  }

  open(userId: string, studioId: string): Notification[] {
    return (
      this.db
        .prepare(
          'SELECT * FROM notifications WHERE user_id = ? AND studio_id = ? AND done_at IS NULL ORDER BY created_at DESC',
        )
        .all(userId, studioId) as NotificationRow[]
    ).map(toNotification)
  }

  /** What someone cleared lately (the Inbox's Done tab), newest first. */
  recentlyDone(userId: string, studioId: string, since: number, limit = 50): Notification[] {
    return (
      this.db
        .prepare(
          'SELECT * FROM notifications WHERE user_id = ? AND studio_id = ? AND done_at IS NOT NULL AND done_at > ? ORDER BY done_at DESC LIMIT ?',
        )
        .all(userId, studioId, since, limit) as NotificationRow[]
    ).map(toNotification)
  }

  done(id: string, userId: string): boolean {
    return (
      Number(
        this.db.prepare('UPDATE notifications SET done_at = ? WHERE id = ? AND user_id = ?').run(this.now(), id, userId)
          .changes,
      ) > 0
    )
  }
}
