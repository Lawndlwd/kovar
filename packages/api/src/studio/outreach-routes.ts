import type { DatabaseSync } from 'node:sqlite'

import { ContactStore, EmailTemplateStore } from '@kovar/db'
import { errorMessage, httpError, notFound } from '@kovar/jobs'
import { type Request, Router } from 'express'

import {
  ContactBody,
  ContactImportBody,
  ContactPatchBody,
  EmailDraftBody,
  EmailPreviewBody,
  EmailSendBody,
  EmailTemplateBody,
} from '../body.js'
import { LOGO_CID, LOGO_PNG_BASE64 } from '../mail/logo.js'
import { contactVars, type Outbox, SAMPLE_CONTACT } from '../mail/outbox.js'
import type { TemplateDrafter } from '../mail/template-draft.js'
import { fillSubject, renderBody } from '../mail/templates.js'
import { type Actor, param, studioContext } from './context.js'

/**
 * A studio's emails to people outside it, for those who run it (owners, producers): its contacts,
 * its templates (drafted with the AI when it's on), and sending one template to some contacts.
 * Without email set up (Settings › Mail), contacts and templates can still be prepared.
 */
export function outreachRoutes(
  db: DatabaseSync,
  actorOf: (req: Request) => Actor | undefined,
  outbox?: Outbox,
  drafter?: TemplateDrafter,
): Router {
  const r = Router({ mergeParams: true })
  const { ctx } = studioContext(db, actorOf)
  const contacts = new ContactStore(db)
  const templates = new EmailTemplateStore(db)

  async function contactCtx(req: Request) {
    const c = await ctx(req, 'configure')
    const contact = contacts.get(param(req, 'contactId'))
    if (contact?.studioId !== c.ws.name) throw notFound('Unknown contact')
    return { ...c, contact }
  }

  async function templateCtx(req: Request) {
    const c = await ctx(req, 'configure')
    const template = templates.get(param(req, 'templateId'))
    if (template?.studioId !== c.ws.name) throw notFound('Unknown template')
    return { ...c, template }
  }

  r.get('/contacts', async (req, res) => {
    const c = await ctx(req, 'configure')
    res.json(contacts.list(c.ws.name))
  })

  r.post('/contacts', async (req, res) => {
    const c = await ctx(req, 'configure')
    const contact = contacts.add(c.ws.name, ContactBody.parse(req.body), c.actor.id)
    c.changed()
    res.status(201).json(contact)
  })

  r.post('/contacts/import', async (req, res) => {
    const c = await ctx(req, 'configure')
    const result = contacts.addMany(c.ws.name, ContactImportBody.parse(req.body).contacts, c.actor.id)
    c.changed()
    res.json(result)
  })

  r.put('/contacts/:contactId', async (req, res) => {
    const c = await contactCtx(req)
    const contact = contacts.update(c.contact.id, ContactPatchBody.parse(req.body))
    c.changed()
    res.json(contact)
  })

  r.delete('/contacts/:contactId', async (req, res) => {
    const c = await contactCtx(req)
    contacts.remove(c.contact.id)
    c.changed()
    res.status(204).end()
  })

  r.get('/email-templates', async (req, res) => {
    const c = await ctx(req, 'configure')
    res.json(templates.list(c.ws.name))
  })

  r.post('/email-templates', async (req, res) => {
    const c = await ctx(req, 'configure')
    const template = templates.add(c.ws.name, EmailTemplateBody.parse(req.body), c.actor.id)
    c.changed()
    res.status(201).json(template)
  })

  r.put('/email-templates/:templateId', async (req, res) => {
    const c = await templateCtx(req)
    const template = templates.update(c.template.id, EmailTemplateBody.parse(req.body), c.actor.id)
    c.changed()
    res.json(template)
  })

  r.delete('/email-templates/:templateId', async (req, res) => {
    const c = await templateCtx(req)
    templates.remove(c.template.id)
    c.changed()
    res.status(204).end()
  })

  // What an email looks like for a sample contact, as it would go out (the logo as data: no attachments).
  r.post('/email-templates/preview', async (req, res) => {
    const c = await ctx(req, 'configure')
    const p = EmailPreviewBody.parse(req.body)
    const vars = contactVars(SAMPLE_CONTACT, {
      org: outbox?.orgName() || c.config.studio.name,
      sender: c.actor.name,
      link: p.link ?? 'https://example.com',
    })
    const { text, html } = renderBody(p.body, vars, {
      linkLabel: 'Open the link',
      unsubscribeUrl: 'https://example.com/unsubscribe',
    })
    res.json({
      subject: fillSubject(p.subject, vars),
      text,
      html: html.replace(`cid:${LOGO_CID}`, `data:image/png;base64,${LOGO_PNG_BASE64}`),
    })
  })

  r.post('/email-templates/draft', async (req, res) => {
    const c = await ctx(req, 'configure')
    if (!drafter) throw httpError(503, 'The AI is off')
    const p = EmailDraftBody.parse(req.body)
    try {
      res.json(
        await drafter(c.ws.path, p.brief, {
          language: p.language,
          current: p.subject !== undefined && p.body !== undefined ? { subject: p.subject, body: p.body } : undefined,
          asker: c.actor.id,
          workspace: c.ws.name,
        }),
      )
    } catch (err) {
      throw httpError(502, `The AI couldn’t write the draft: ${errorMessage(err).slice(0, 300)}`)
    }
  })

  // The send history, and whether the studio can send now.
  r.get('/emails', async (req, res) => {
    const c = await ctx(req, 'configure')
    res.json({
      configured: outbox?.configured() ?? false,
      dailyLimit: outbox?.dailyLimit ?? 0,
      left: outbox?.left(c.ws.name) ?? 0,
      sends: outbox?.history(c.ws.name) ?? [],
    })
  })

  r.post('/emails', async (req, res) => {
    const c = await ctx(req, 'configure')
    if (!outbox?.configured()) throw httpError(503, 'Email isn’t set up: fill in Settings › Mail')
    const p = EmailSendBody.parse(req.body)
    const template = templates.get(p.templateId)
    if (template?.studioId !== c.ws.name) throw notFound('Unknown template')
    const subscribed = p.contactIds.filter((id) => {
      const contact = contacts.get(id)
      return contact?.studioId === c.ws.name && contact.unsubscribedAt === null
    }).length
    const left = outbox.left(c.ws.name)
    if (subscribed > left)
      throw httpError(
        429,
        `That’s ${subscribed} emails; the studio can send ${left} more today (${outbox.dailyLimit} a day)`,
      )
    const batch = outbox.send(
      { id: c.ws.name, name: c.config.studio.name },
      { template, sender: c.actor.name, link: p.link ?? '' },
      p.contactIds,
      c.actor.id,
      c.changed,
    )
    c.changed()
    res.status(202).json(batch)
  })

  return r
}
