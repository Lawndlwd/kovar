// Sending kovar's emails over SMTP (any provider), with the
// settings and templates saved in Settings › Mail.
import type { MailStore, SmtpSettings } from '@kovar/db'
import { createTransport } from 'nodemailer'

import { LOGO_CID, LOGO_PNG_BASE64 } from './logo.js'
import { unseal } from './seal.js'
import { fillSubject, renderBody, templateKind } from './templates.js'

export type OutgoingMail = {
  to: string
  subject: string
  text: string
  html: string
  /** Extra headers (an email to a contact carries List-Unsubscribe). */
  headers?: Record<string, string>
}

/** Hands one email to the SMTP server; the seam tests replace. */
export type Transport = (smtp: SmtpSettings & { password: string }, mail: OutgoingMail) => Promise<void>

/** Ports where the connection is encrypted from the first byte; the others upgrade with STARTTLS. */
const TLS_PORTS = new Set([465, 2465])

const smtpTransport: Transport = async (s, m) => {
  const t = createTransport({
    host: s.host,
    port: s.port,
    secure: TLS_PORTS.has(s.port),
    requireTLS: !TLS_PORTS.has(s.port),
    auth: { user: s.user, pass: s.password },
    connectionTimeout: 15_000,
  })
  try {
    await t.sendMail({
      from: { name: s.fromName || 'Kovar', address: s.fromAddress },
      ...m,
      // The logo the HTML shows (cid:), inside the email itself.
      attachments: [{ filename: 'kovar.png', content: Buffer.from(LOGO_PNG_BASE64, 'base64'), cid: LOGO_CID }],
    })
  } finally {
    t.close()
  }
}

export type Mailer = ReturnType<typeof createMailer>

export function createMailer(
  store: MailStore,
  key: Buffer,
  { orgName = () => '', transport = smtpTransport }: { orgName?: () => string; transport?: Transport | undefined } = {},
) {
  /** The settings with the password opened, or why kovar can't send yet. */
  function ready(): { ok: true; smtp: SmtpSettings & { password: string } } | { ok: false; why: string } {
    const s = store.smtp()
    if (!s?.host || !s.fromAddress) return { ok: false, why: 'Email isn’t set up: fill in Settings › Mail' }
    const password = s.passwordSealed ? unseal(s.passwordSealed, key) : ''
    if (password === null) return { ok: false, why: 'The saved SMTP password can’t be read: enter it again' }
    return { ok: true, smtp: { ...s, password } }
  }

  return {
    /** Whether kovar can send (shown on the invite form). */
    configured: () => ready().ok,

    /**
     * Sends template `kind` (saved words, else kovar's own) to `to`, filled with `vars` and the
     * organization's name ({{org}}: its name, else the studio's). Throws why it can't.
     */
    async send(kind: string, to: string, vars: Record<string, string>): Promise<void> {
      const r = ready()
      if (!r.ok) throw new Error(r.why)
      const def = templateKind(kind)
      if (!def) throw new Error(`No email called ${kind}`)
      const saved = store.template(kind)
      const all = { org: orgName() || vars.workspace || 'your team', ...vars }
      const subject = fillSubject(saved?.subject ?? def.subject, all)
      const { text, html } = renderBody(saved?.body ?? def.body, all, def)
      await transport(r.smtp, { to, subject, text, html })
    },

    /** Sends an email already written (a studio's email to a contact). Throws why it can't. */
    async deliver(mail: OutgoingMail): Promise<void> {
      const r = ready()
      if (!r.ok) throw new Error(r.why)
      await transport(r.smtp, mail)
    },

    /** The organization's name, for {{org}}. */
    orgName,
  }
}
