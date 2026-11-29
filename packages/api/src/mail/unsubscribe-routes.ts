// The page an email's unsubscribe link opens, outside the app: anyone with the link (its token is the
// secret) can stop the studio's emails to them. Opening it only asks; the button (or a mail
// provider's one-click POST, RFC 8058) unsubscribes, so a link scanner opening it changes nothing.
import type { DatabaseSync } from 'node:sqlite'

import { ContactStore, StudioStore } from '@kovar/db'
import { type Response, Router } from 'express'

const escapeHtml = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

function page(res: Response, status: number, title: string, body: string) {
  res
    .status(status)
    .type('html')
    .set('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'")
    .set('cache-control', 'no-store')
    .send(
      `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title></head><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:480px;margin:15vh auto;padding:0 24px;color:#1b1b16;line-height:1.5"><h1 style="font-size:22px">${escapeHtml(title)}</h1>${body}</body></html>`,
    )
}

export function unsubscribeRoutes(db: DatabaseSync, orgName: () => string = () => ''): Router {
  const r = Router()
  const contacts = new ContactStore(db)
  const studios = new StudioStore(db)
  const fromWhom = (studioId: string) => orgName() || studios.config(studioId)?.studio.name || studioId

  r.get('/:token', (req, res) => {
    const c = contacts.byToken(req.params.token)
    if (!c) {
      page(res, 404, 'Link not found', '<p>This unsubscribe link is not valid any more.</p>')
      return
    }
    const who = escapeHtml(fromWhom(c.studioId))
    if (c.unsubscribedAt !== null) {
      page(res, 200, 'You are unsubscribed', `<p>${who} won’t email ${escapeHtml(c.email)} again.</p>`)
      return
    }
    page(
      res,
      200,
      'Unsubscribe?',
      `<p>Stop emails from ${who} to ${escapeHtml(c.email)}.</p><form method="post"><button type="submit" style="font:inherit;padding:10px 18px;border-radius:8px;border:0;background:#273918;color:#F4F7EC;cursor:pointer">Unsubscribe</button></form>`,
    )
  })

  r.post('/:token', (req, res) => {
    const c = contacts.byToken(req.params.token)
    if (!c || !contacts.unsubscribe(req.params.token)) {
      page(res, 404, 'Link not found', '<p>This unsubscribe link is not valid any more.</p>')
      return
    }
    page(
      res,
      200,
      'You are unsubscribed',
      `<p>${escapeHtml(fromWhom(c.studioId))} won’t email ${escapeHtml(c.email)} again.</p>`,
    )
  })

  return r
}
