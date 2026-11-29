// A studio's emails to its contacts: written from one of its templates for each contact, then sent
// one at a time in the background (so a long list doesn't hold the request, and the SMTP server
// isn't flooded), each recorded in the send history. An unsubscribed contact is never emailed.
import type { DatabaseSync } from 'node:sqlite'

import { type Contact, ContactStore, type EmailSend, EmailSendStore, type EmailTemplate } from '@kovar/db'
import { errorMessage } from '@kovar/jobs'

import type { Mailer } from './mailer.js'
import { fillSubject, renderBody } from './templates.js'

/** What a contact template's placeholders stand for, filled in for one contact. */
export function contactVars(
  contact: Pick<Contact, 'name' | 'email' | 'company'>,
  from: { org: string; sender: string; link: string },
): Record<string, string> {
  const name = contact.name.trim()
  return {
    name: name || 'there',
    first_name: name.split(/\s+/)[0] || 'there',
    company: contact.company,
    email: contact.email,
    org: from.org,
    sender: from.sender,
    link: from.link,
  }
}

/** Values for previews. */
export const SAMPLE_CONTACT = { name: 'Sam Lee', email: 'sam@example.com', company: 'Acme' }

/** The unsubscribe page's address for a contact's token. */
const unsubscribePath = (token: string) => `/kovar/api/unsubscribe/${token}`

export type Outbox = ReturnType<typeof createOutbox>

/** One email to send: who, and what it says. */
export type Letter = { template: Pick<EmailTemplate, 'name' | 'subject' | 'body'>; sender: string; link: string }

export function createOutbox({
  db,
  mailer,
  origin,
  dailyLimit,
  gapMs = 1000,
  wait = (ms: number) =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, ms)
    }),
}: {
  db: DatabaseSync
  mailer: Pick<Mailer, 'configured' | 'deliver' | 'orgName'>
  /** The app's address, for the unsubscribe links. */
  origin: string
  /** At most this many emails a studio sends in 24 hours. */
  dailyLimit: number
  /** Waits between two emails. */
  gapMs?: number
  wait?: (ms: number) => Promise<void>
}) {
  const sends = new EmailSendStore(db)
  const contacts = new ContactStore(db)
  // A batch cut short by a restart doesn't resume: its unsent emails are marked failed, never sent twice.
  sends.abandonQueued()
  // One batch at a time on this server.
  let queue: Promise<void> = Promise.resolve()

  const org = (studioName: string) => mailer.orgName() || studioName

  /** The email `letter` makes for `contact`. */
  function write(letter: Letter, contact: Contact & { token: string }, studioName: string) {
    const vars = contactVars(contact, { org: org(studioName), sender: letter.sender, link: letter.link })
    const unsubscribe = `${origin}${unsubscribePath(contact.token)}`
    const { text, html } = renderBody(letter.template.body, vars, {
      linkLabel: 'Open the link',
      unsubscribeUrl: unsubscribe,
    })
    return {
      to: contact.email,
      subject: fillSubject(letter.template.subject, vars),
      text,
      html,
      headers: { 'List-Unsubscribe': `<${unsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    }
  }

  /** Sends a batch's queued emails one after another, each recorded as sent or failed. */
  async function deliverAll(work: EmailSend[], letter: Letter, studioName: string, onProgress: () => void) {
    for (const [i, s] of work.entries()) {
      const c = s.contactId ? contacts.get(s.contactId) : undefined
      try {
        // Unsubscribed (or removed) since the batch was queued: not sent.
        if (c?.unsubscribedAt !== null) throw new Error('No longer a subscribed contact')
        await mailer.deliver(write(letter, c, studioName))
        sends.sent(s.id)
      } catch (err) {
        sends.failed(s.id, errorMessage(err))
      }
      onProgress()
      if (i < work.length - 1) await wait(gapMs)
    }
  }

  return {
    configured: () => mailer.configured(),
    orgName: () => mailer.orgName(),
    dailyLimit,
    /** How many more emails the studio may send today. */
    left: (studioId: string) => Math.max(0, dailyLimit - sends.sentToday(studioId)),

    /**
     * Records `letter` to each of `contactIds` (unsubscribed ones as skipped) and starts sending in
     * the background; `onProgress` runs as emails go out. Returns the batch as recorded.
     */
    send(
      studio: { id: string; name: string },
      letter: Letter,
      contactIds: string[],
      by: string,
      onProgress: () => void,
    ): EmailSend[] {
      const list = contactIds.flatMap((id) => {
        const c = contacts.get(id)
        return c && c.studioId === studio.id ? [c] : []
      })
      const batch = sends.queue(
        studio.id,
        letter.template.name,
        list.map((c) => ({
          contactId: c.id,
          email: c.email,
          subject: write(letter, c, studio.name).subject,
          skipped: c.unsubscribedAt !== null,
        })),
        by,
      )
      const work = batch.filter((s) => s.status === 'queued')
      queue = queue.then(() => deliverAll(work, letter, studio.name, onProgress))
      return batch
    },

    history: (studioId: string) => sends.recent(studioId),
  }
}
