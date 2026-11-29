/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { studioError } from './errors.js'
import { newId } from './json.js'

/** An email a studio writes once and sends to its contacts, with {{placeholders}}. */
export type EmailTemplate = { id: string; name: string; subject: string; body: string; updatedAt: number }

export type EmailTemplateInput = { name: string; subject: string; body: string }

type Row = {
  id: string
  studio_id: string
  name: string
  subject: string
  body: string
  updated_at: number
}

const toTemplate = (r: Row): EmailTemplate => ({
  id: r.id,
  name: r.name,
  subject: r.subject,
  body: r.body,
  updatedAt: r.updated_at,
})

/** A studio's email templates. */
export class EmailTemplateStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  list(studioId: string): EmailTemplate[] {
    return (
      this.db
        .prepare('SELECT * FROM email_templates WHERE studio_id = ? ORDER BY name COLLATE NOCASE')
        .all(studioId) as Row[]
    ).map(toTemplate)
  }

  get(id: string): (EmailTemplate & { studioId: string }) | undefined {
    const r = this.db.prepare('SELECT * FROM email_templates WHERE id = ?').get(id) as Row | undefined
    return r ? { ...toTemplate(r), studioId: r.studio_id } : undefined
  }

  add(studioId: string, input: EmailTemplateInput, by: string | null): EmailTemplate {
    const id = newId()
    const t = clean(input)
    this.db
      .prepare(
        'INSERT INTO email_templates (id, studio_id, name, subject, body, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(id, studioId, t.name, t.subject, t.body, this.now(), by)
    return this.require(id)
  }

  update(id: string, input: EmailTemplateInput, by: string | null): EmailTemplate {
    this.require(id)
    const t = clean(input)
    this.db
      .prepare(
        'UPDATE email_templates SET name = ?, subject = ?, body = ?, updated_at = ?, updated_by = ? WHERE id = ?',
      )
      .run(t.name, t.subject, t.body, this.now(), by, id)
    return this.require(id)
  }

  remove(id: string): boolean {
    return Number(this.db.prepare('DELETE FROM email_templates WHERE id = ?').run(id).changes) > 0
  }

  private require(id: string): EmailTemplate {
    const r = this.db.prepare('SELECT * FROM email_templates WHERE id = ?').get(id) as Row | undefined
    if (!r) throw studioError(404, 'Unknown template')
    return toTemplate(r)
  }
}

function clean(input: EmailTemplateInput): EmailTemplateInput {
  const t = { name: input.name.trim(), subject: input.subject.trim(), body: input.body.trim() }
  if (!t.name) throw studioError(400, 'A template needs a name')
  if (!t.subject) throw studioError(400, 'A template needs a subject')
  if (!t.body) throw studioError(400, 'A template needs some words')
  return t
}
