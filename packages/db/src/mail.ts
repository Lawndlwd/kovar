/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { SettingsStore } from './settings.js'

/** How kovar sends mail. The password is sealed by the api (never stored or shown in clear). */
export type SmtpSettings = {
  host: string
  port: number
  user: string
  fromAddress: string
  fromName: string
  passwordSealed: string | null
}

/** One email's words: a subject and a body with {{placeholders}}. */
export type MailTemplate = { kind: string; subject: string; body: string; updatedAt: number; updatedBy: string | null }

type TemplateRow = { kind: string; subject: string; body: string; updated_at: number; updated_by: string | null }

const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback)

export class MailStore {
  private readonly settings: SettingsStore

  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {
    this.settings = new SettingsStore(db, now)
  }

  /** The SMTP settings, or undefined before they were ever saved. */
  smtp(): SmtpSettings | undefined {
    const v = this.settings.get('smtp')
    if (!v) return undefined
    return {
      host: str(v.host),
      port: typeof v.port === 'number' ? v.port : 465,
      user: str(v.user),
      fromAddress: str(v.fromAddress),
      fromName: str(v.fromName),
      passwordSealed: typeof v.passwordSealed === 'string' ? v.passwordSealed : null,
    }
  }

  setSmtp(s: SmtpSettings, by: string): void {
    this.settings.set('smtp', { ...s }, by)
  }

  /** The saved templates (a kind with none saved uses kovar's own words). */
  templates(): MailTemplate[] {
    return (this.db.prepare('SELECT * FROM mail_templates ORDER BY kind').all() as TemplateRow[]).map((r) => ({
      kind: r.kind,
      subject: r.subject,
      body: r.body,
      updatedAt: r.updated_at,
      updatedBy: r.updated_by,
    }))
  }

  template(kind: string): MailTemplate | undefined {
    return this.templates().find((t) => t.kind === kind)
  }

  setTemplate(kind: string, subject: string, body: string, by: string): void {
    this.db
      .prepare(
        `INSERT INTO mail_templates (kind, subject, body, updated_at, updated_by) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (kind) DO UPDATE SET subject = excluded.subject, body = excluded.body,
           updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
      )
      .run(kind, subject, body, this.now(), by)
  }

  /** Back to kovar's own words. */
  resetTemplate(kind: string): void {
    this.db.prepare('DELETE FROM mail_templates WHERE kind = ?').run(kind)
  }
}
