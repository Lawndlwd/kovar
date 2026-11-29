// Settings › Mail, for owners: how kovar sends email (the SMTP password is write-only: saved sealed,
// never sent back), a test send, and the emails' templates.
import { MailStore } from '@kovar/db'
import { errorMessage, httpError, notFound } from '@kovar/jobs'
import { Router } from 'express'
import { z } from 'zod'

import { needOwner } from '../auth/guard.js'
import type { Auth } from '../auth/service.js'
import { LOGO_CID, LOGO_PNG_BASE64 } from './logo.js'
import type { Mailer } from './mailer.js'
import { seal } from './seal.js'
import { fillSubject, renderBody, TEMPLATE_KINDS, templateKind } from './templates.js'

const SmtpBody = z.object({
  host: z.string().trim().min(1).max(200),
  port: z.number().int().min(1).max(65_535),
  user: z.string().trim().max(200),
  fromAddress: z.email().max(200),
  fromName: z.string().trim().max(100).default('kovar'),
  /** Left out: keep the saved one. Empty: no password. */
  password: z.string().max(1000).optional(),
})
const TestBody = z.object({ to: z.email().max(200).optional() })
const TemplateBody = z.object({
  subject: z.string().trim().min(1).max(300),
  body: z.string().trim().min(1).max(20_000),
})
const PreviewBody = z.object({ kind: z.string().max(40), subject: z.string().max(300), body: z.string().max(20_000) })

export function mailRoutes(auth: Auth, mailer: Mailer, key: Buffer): Router {
  const r = Router()
  const store = new MailStore(auth.db)

  r.get('/', (req, res) => {
    needOwner(auth, req)
    const s = store.smtp()
    res.json({
      configured: mailer.configured(),
      smtp: s
        ? {
            host: s.host,
            port: s.port,
            user: s.user,
            fromAddress: s.fromAddress,
            fromName: s.fromName,
            hasPassword: Boolean(s.passwordSealed),
          }
        : null,
      templates: TEMPLATE_KINDS.map((k) => {
        const saved = store.template(k.kind)
        return {
          kind: k.kind,
          label: k.label,
          placeholders: k.placeholders,
          subject: saved?.subject ?? k.subject,
          body: saved?.body ?? k.body,
          custom: Boolean(saved),
        }
      }),
    })
  })

  r.put('/smtp', (req, res) => {
    const { user } = needOwner(auth, req)
    const { password, ...rest } = SmtpBody.parse(req.body)
    const before = store.smtp()?.passwordSealed ?? null
    const passwordSealed = password === undefined ? before : password ? seal(password, key) : null
    store.setSmtp({ ...rest, passwordSealed }, user.id)
    res.status(204).end()
  })

  r.post('/test', async (req, res) => {
    const { user } = needOwner(auth, req)
    const to = TestBody.parse(req.body ?? {}).to ?? user.email
    if (!to) throw httpError(400, 'Where to? Add your email in Settings › Team, or type an address')
    try {
      await mailer.send('test', to, { name: user.name })
    } catch (err) {
      throw httpError(502, `The test didn’t go out: ${errorMessage(err)}`)
    }
    res.json({ sentTo: to })
  })

  // What an email looks like with sample values, exactly as it would go out.
  r.post('/preview', (req, res) => {
    needOwner(auth, req)
    const p = PreviewBody.parse(req.body)
    const kind = templateKind(p.kind)
    if (!kind) throw notFound('No such email')
    const { text, html } = renderBody(p.body, kind.sample, kind.linkLabel)
    // The preview has no attachments: the logo goes in as data.
    res.json({
      subject: fillSubject(p.subject, kind.sample),
      text,
      html: html.replace(`cid:${LOGO_CID}`, `data:image/png;base64,${LOGO_PNG_BASE64}`),
    })
  })

  r.put('/templates/:kind', (req, res) => {
    const { user } = needOwner(auth, req)
    const kind = templateKind(req.params.kind)
    if (!kind) throw notFound('No such email')
    const { subject, body } = TemplateBody.parse(req.body)
    store.setTemplate(kind.kind, subject, body, user.id)
    res.status(204).end()
  })

  r.delete('/templates/:kind', (req, res) => {
    needOwner(auth, req)
    const kind = templateKind(req.params.kind)
    if (!kind) throw notFound('No such email')
    store.resetTemplate(kind.kind)
    res.status(204).end()
  })

  return r
}
