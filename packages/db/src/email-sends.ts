/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { newId } from './json.js'

/** Where one email is: waiting its turn, gone out, failed, or not sent (they unsubscribed). */
type EmailSendStatus = 'queued' | 'sent' | 'failed' | 'skipped'

/** One email to one contact, as the studio's send history keeps it. */
export type EmailSend = {
  id: string
  batchId: string
  templateName: string
  contactId: string | null
  email: string
  subject: string
  status: EmailSendStatus
  error: string | null
  sentBy: string
  createdAt: number
  sentAt: number | null
}

export type EmailSendInput = { contactId: string; email: string; subject: string; skipped?: boolean }

type Row = {
  id: string
  studio_id: string
  batch_id: string
  template_name: string
  contact_id: string | null
  email: string
  subject: string
  status: EmailSendStatus
  error: string | null
  sent_by: string
  created_at: number
  sent_at: number | null
}

const toSend = (r: Row): EmailSend => ({
  id: r.id,
  batchId: r.batch_id,
  templateName: r.template_name,
  contactId: r.contact_id,
  email: r.email,
  subject: r.subject,
  status: r.status,
  error: r.error,
  sentBy: r.sent_by,
  createdAt: r.created_at,
  sentAt: r.sent_at,
})

const DAY_MS = 24 * 60 * 60 * 1000

/** Every email a studio sent its contacts: the history, and what counts toward the daily limit. */
export class EmailSendStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  /** Records a batch, each email queued (or skipped), and returns its emails. */
  queue(studioId: string, templateName: string, emails: EmailSendInput[], by: string): EmailSend[] {
    const batchId = newId()
    const at = this.now()
    const stmt = this.db.prepare(
      `INSERT INTO email_sends (id, studio_id, batch_id, template_name, contact_id, email, subject, status, sent_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const e of emails)
      stmt.run(
        newId(),
        studioId,
        batchId,
        templateName,
        e.contactId,
        e.email,
        e.subject,
        e.skipped ? 'skipped' : 'queued',
        by,
        at,
      )
    return this.batch(batchId)
  }

  batch(batchId: string): EmailSend[] {
    return (this.db.prepare('SELECT * FROM email_sends WHERE batch_id = ? ORDER BY rowid').all(batchId) as Row[]).map(
      toSend,
    )
  }

  /** The newest batches first, each in the order it was sent. */
  recent(studioId: string, limit = 200): EmailSend[] {
    return (
      this.db
        .prepare('SELECT * FROM email_sends WHERE studio_id = ? ORDER BY created_at DESC, rowid LIMIT ?')
        .all(studioId, limit) as Row[]
    ).map(toSend)
  }

  /** How many emails the studio tried to send (or will) in the last 24 hours: failed ones count too. */
  sentToday(studioId: string): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS n FROM email_sends WHERE studio_id = ? AND status != 'skipped' AND created_at > ?")
      .get(studioId, this.now() - DAY_MS) as { n: number }
    return row.n
  }

  sent(id: string): void {
    this.db
      .prepare("UPDATE email_sends SET status = 'sent', sent_at = ?, error = NULL WHERE id = ?")
      .run(this.now(), id)
  }

  failed(id: string, error: string): void {
    this.db.prepare("UPDATE email_sends SET status = 'failed', error = ? WHERE id = ?").run(error.slice(0, 500), id)
  }

  /** Emails still queued (a restart cut a batch short): marked failed, so none goes out twice. */
  abandonQueued(): number {
    return Number(
      this.db
        .prepare(
          "UPDATE email_sends SET status = 'failed', error = 'Interrupted: the server restarted' WHERE status = 'queued'",
        )
        .run().changes,
    )
  }
}
