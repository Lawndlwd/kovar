/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import { randomBytes } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

import { studioError } from './errors.js'
import { jsonArray, newId, strings } from './json.js'

/** Someone outside the studio it emails: a guest, a sponsor, a client. */
export type Contact = {
  id: string
  email: string
  name: string
  company: string
  tags: string[]
  note: string
  /** When they unsubscribed: no email from the studio reaches them again. */
  unsubscribedAt: number | null
  createdAt: number
}

export type ContactInput = { email: string; name?: string; company?: string; tags?: string[]; note?: string }

type Row = {
  id: string
  studio_id: string
  email: string
  name: string
  company: string
  tags: string
  note: string
  unsubscribe_token: string
  unsubscribed_at: number | null
  created_at: number
}

const toContact = (r: Row): Contact => ({
  id: r.id,
  email: r.email,
  name: r.name,
  company: r.company,
  tags: strings(jsonArray(r.tags)),
  note: r.note,
  unsubscribedAt: r.unsubscribed_at,
  createdAt: r.created_at,
})

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Tags, trimmed, without blanks or repeats. */
const cleanTags = (tags: string[] = []) => [...new Set(tags.map((t) => t.trim()).filter(Boolean))]

/** A studio's contacts. Each has its own unsubscribe token, the secret in its emails' unsubscribe link. */
export class ContactStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  list(studioId: string): Contact[] {
    return (
      this.db
        .prepare("SELECT * FROM contacts WHERE studio_id = ? ORDER BY COALESCE(NULLIF(name, ''), email) COLLATE NOCASE")
        .all(studioId) as Row[]
    ).map(toContact)
  }

  get(id: string): (Contact & { studioId: string; token: string }) | undefined {
    const r = this.db.prepare('SELECT * FROM contacts WHERE id = ?').get(id) as Row | undefined
    return r ? { ...toContact(r), studioId: r.studio_id, token: r.unsubscribe_token } : undefined
  }

  /** Adds a contact; an address the studio already has is refused. */
  add(studioId: string, input: ContactInput, by: string | null): Contact {
    const email = input.email.trim()
    if (!EMAIL.test(email)) throw studioError(400, `Not an email address: ${email}`)
    if (this.byEmail(studioId, email)) throw studioError(409, `${email} is already a contact`)
    const id = newId()
    this.db
      .prepare(
        `INSERT INTO contacts (id, studio_id, email, name, company, tags, note, unsubscribe_token, created_at, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        studioId,
        email,
        input.name?.trim() ?? '',
        input.company?.trim() ?? '',
        JSON.stringify(cleanTags(input.tags)),
        input.note?.trim() ?? '',
        randomBytes(24).toString('base64url'),
        this.now(),
        by,
      )
    const added = this.get(id)
    if (!added) throw studioError(500, 'The contact was not saved')
    return added
  }

  /** Adds many (an import): addresses already there or not valid are skipped, and counted. */
  addMany(studioId: string, inputs: ContactInput[], by: string | null): { added: number; skipped: number } {
    let added = 0
    for (const input of inputs)
      try {
        this.add(studioId, input, by)
        added++
      } catch {
        // already a contact, or not an address
      }
    return { added, skipped: inputs.length - added }
  }

  /** Changes a contact's details; its address stays (a new address is a new contact). */
  update(id: string, patch: Omit<ContactInput, 'email'>): Contact {
    const c = this.get(id)
    if (!c) throw studioError(404, 'Unknown contact')
    this.db
      .prepare('UPDATE contacts SET name = ?, company = ?, tags = ?, note = ? WHERE id = ?')
      .run(
        patch.name?.trim() ?? c.name,
        patch.company?.trim() ?? c.company,
        JSON.stringify(patch.tags ? cleanTags(patch.tags) : c.tags),
        patch.note?.trim() ?? c.note,
        id,
      )
    const updated = this.get(id)
    if (!updated) throw studioError(404, 'Unknown contact')
    return updated
  }

  remove(id: string): boolean {
    return Number(this.db.prepare('DELETE FROM contacts WHERE id = ?').run(id).changes) > 0
  }

  /** The contact an unsubscribe link is for. */
  byToken(token: string): (Contact & { studioId: string }) | undefined {
    const r = this.db.prepare('SELECT * FROM contacts WHERE unsubscribe_token = ?').get(token) as Row | undefined
    return r ? { ...toContact(r), studioId: r.studio_id } : undefined
  }

  /** Unsubscribes the contact a link is for (again is fine); false when the link is unknown. */
  unsubscribe(token: string): boolean {
    const c = this.byToken(token)
    if (!c) return false
    if (c.unsubscribedAt === null)
      this.db.prepare('UPDATE contacts SET unsubscribed_at = ? WHERE id = ?').run(this.now(), c.id)
    return true
  }

  private byEmail(studioId: string, email: string): Row | undefined {
    return this.db.prepare('SELECT * FROM contacts WHERE studio_id = ? AND email = ?').get(studioId, email) as
      | Row
      | undefined
  }
}
