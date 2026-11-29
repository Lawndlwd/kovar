import { describe, expect, it } from 'vitest'

import { ContactStore } from './contacts.js'
import { openDatabase } from './database.js'
import { EmailSendStore } from './email-sends.js'
import { EmailTemplateStore } from './email-templates.js'

describe('contacts', () => {
  it('keep one contact per address in each studio, and import the rest', () => {
    const contacts = new ContactStore(openDatabase(':memory:'), () => 5)
    const sam = contacts.add('alpha', { email: ' sam@example.com ', name: 'Sam', tags: ['guest', 'guest', ' '] }, 'u1')
    expect(sam).toMatchObject({ email: 'sam@example.com', name: 'Sam', tags: ['guest'], unsubscribedAt: null })
    expect(() => contacts.add('alpha', { email: 'SAM@example.com' }, 'u1')).toThrow(/already a contact/)
    expect(() => contacts.add('alpha', { email: 'not an address' }, 'u1')).toThrow(/Not an email/)
    // Another studio has its own contacts.
    contacts.add('beta', { email: 'sam@example.com' }, 'u1')
    expect(
      contacts.addMany('alpha', [{ email: 'ana@example.com' }, { email: 'sam@example.com' }, { email: 'x' }], 'u1'),
    ).toEqual({ added: 1, skipped: 2 })
    expect(contacts.list('alpha').map((c) => c.email)).toEqual(['ana@example.com', 'sam@example.com'])
    expect(contacts.update(sam.id, { company: 'Acme' })).toMatchObject({ name: 'Sam', company: 'Acme' })
  })

  it('unsubscribe through their own link only', () => {
    const contacts = new ContactStore(openDatabase(':memory:'), () => 9)
    const sam = contacts.add('alpha', { email: 'sam@example.com' }, null)
    const token = contacts.get(sam.id)?.token ?? ''
    expect(token.length).toBeGreaterThan(20)
    expect(contacts.unsubscribe('wrong')).toBe(false)
    expect(contacts.unsubscribe(token)).toBe(true)
    expect(contacts.unsubscribe(token)).toBe(true)
    expect(contacts.get(sam.id)?.unsubscribedAt).toBe(9)
  })
})

describe('email templates', () => {
  it('need a name, a subject and words', () => {
    const templates = new EmailTemplateStore(openDatabase(':memory:'), () => 3)
    const t = templates.add('alpha', { name: 'Guest reminder', subject: 'See you {{date}}', body: 'Hi {{name}}' }, 'u1')
    expect(templates.list('alpha')).toEqual([t])
    expect(templates.list('beta')).toEqual([])
    expect(() => templates.update(t.id, { name: ' ', subject: 's', body: 'b' }, 'u1')).toThrow(/needs a name/)
    expect(templates.update(t.id, { name: 'Reminder', subject: 's', body: 'b' }, 'u1').name).toBe('Reminder')
    expect(templates.remove(t.id)).toBe(true)
  })
})

describe('email sends', () => {
  it('count what went out in the last day, and never leave one queued after a restart', () => {
    let now = 1_000_000_000
    const sends = new EmailSendStore(openDatabase(':memory:'), () => now)
    const batch = sends.queue(
      'alpha',
      'Reminder',
      [
        { contactId: 'c1', email: 'a@example.com', subject: 'Hi' },
        { contactId: 'c2', email: 'b@example.com', subject: 'Hi', skipped: true },
        { contactId: 'c3', email: 'c@example.com', subject: 'Hi' },
      ],
      'u1',
    )
    expect(batch.map((s) => s.status)).toEqual(['queued', 'skipped', 'queued'])
    expect(sends.sentToday('alpha')).toBe(2)
    sends.sent(batch[0]?.id ?? '')
    expect(sends.abandonQueued()).toBe(1)
    expect(sends.batch(batch[0]?.batchId ?? '').map((s) => s.status)).toEqual(['sent', 'skipped', 'failed'])
    now += 25 * 60 * 60 * 1000
    expect(sends.sentToday('alpha')).toBe(0)
  })
})
