// The emails kovar sends, each with kovar's own words (used until someone saves their own in
// Settings › Mail) and the {{placeholders}} it fills in. One body is written; the plain-text and HTML
// versions are both made from it.
import { LOGO_CID } from './logo.js'

/** What a template's placeholders stand for, shown beside it in Settings › Mail. */
type Placeholder = { key: string; means: string }

export type TemplateKind = {
  kind: string
  label: string
  subject: string
  body: string
  placeholders: Placeholder[]
  /** Values for the preview in Settings › Mail. */
  sample: Record<string, string>
  /** The button {{link}} becomes in the HTML (placeholders allowed). */
  linkLabel: string
  /** The card's top: a small kicker and a big heading (placeholders allowed). */
  heading?: { kicker: string; title: string }
  /** The facts, as a sheet of label and value above the button (rows whose value is empty go away). */
  facts?: Array<{ label: string; value: string }>
}

// Emails come from the organization (its name, {{org}}), not from kovar: kovar is the app its team
// works in, shown by its wordmark at the top and a line at the bottom.
const ORG = { key: 'org', means: 'your organization’s name (Settings › Team)' }

export const TEMPLATE_KINDS: TemplateKind[] = [
  {
    kind: 'invite',
    label: 'Invite',
    subject: '{{inviter}} invited you to join {{org}} on Kovar',
    body: [
      'Hi {{name}},',
      '',
      '{{inviter}} would like you to join the {{org}} team on Kovar, where it plans, makes and reviews its pieces together.',
      '',
      '{{note}}',
      '',
      '{{link}}',
      '',
      'Open the link on your phone or computer and create a passkey: there is no password to remember. The link works once.',
      '',
      'If you weren’t expecting this, you can ignore this email.',
    ].join('\n'),
    placeholders: [
      { key: 'name', means: 'their name (or "there")' },
      { key: 'inviter', means: 'who invited them' },
      ORG,
      { key: 'workspace', means: 'the studio they join' },
      { key: 'role', means: 'their role, e.g. a Producer' },
      { key: 'note', means: 'your personal note (the line goes away without one)' },
      { key: 'link', means: 'the join button' },
      { key: 'expires', means: 'when the link stops working' },
    ],
    sample: {
      name: 'Sam',
      inviter: 'Alex',
      org: 'Acme Studio',
      workspace: 'Production',
      role: 'a Producer',
      note: 'Welcome aboard! We film on Thursdays.',
      link: 'https://kovar.example.com/invite/ABCD-EFGH-JKLM-NPQR',
      expires: 'Saturday 6 December',
    },
    linkLabel: 'Join {{org}}',
    heading: { kicker: 'Invitation', title: 'You’re invited to {{org}}' },
    facts: [
      { label: 'Invited by', value: '{{inviter}}' },
      { label: 'Studio', value: '{{workspace}}' },
      { label: 'Joining as', value: '{{role}}' },
      { label: 'Link works until', value: '{{expires}}' },
    ],
  },
  {
    kind: 'test',
    label: 'Test email',
    subject: '{{org}} can send email',
    body: 'Hi {{name}},\n\nThis is a test from {{org}}: email is set up and working.',
    placeholders: [{ key: 'name', means: 'who sent the test' }, ORG],
    sample: { name: 'Alex', org: 'Acme Studio' },
    linkLabel: 'Open Kovar',
    heading: { kicker: 'Test email', title: 'Email works' },
  },
]

export const templateKind = (kind: string) => TEMPLATE_KINDS.find((t) => t.kind === kind)

const PLACEHOLDER = /\{\{\s*(\w+)\s*\}\}/g

/** The subject with its placeholders filled (on one line). */
export function fillSubject(subject: string, vars: Record<string, string>): string {
  return subject
    .replace(PLACEHOLDER, (_, k: string) => vars[k] ?? '')
    .replaceAll(/\s+/g, ' ')
    .trim()
}

// The email as a card on a soft background, in tables and inline styles (what every mail app, Outlook
// included, draws the same): a dark band with Kovar's logo, the heading, the words, the facts as a
// sheet, a wide button, and who it's from underneath. Colours are kovar's own (web/src/kovar.css).
const C = {
  canvas: '#EFF1E7',
  card: '#FFFFFF',
  band: '#273918',
  onBand: '#F4F7EC',
  ink: '#070707',
  text: '#2B2D27',
  muted: '#5E6258',
  sage: '#7F8B5B',
  soft: '#DFE9C1',
  sheet: '#F6F7F1',
  line: '#D9DDCF',
}
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,Helvetica,Arial,sans-serif"
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace"
const LABEL = `font-family:${MONO};font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase`

const escapeHtml = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

/** A paragraph's text with its placeholders filled, escaped, its line breaks kept. */
function inline(p: string, vars: Record<string, string>): string {
  // split with a capture group alternates text and placeholder names.
  return p
    .split(PLACEHOLDER)
    .map((part, i) => (i % 2 === 0 ? escapeHtml(part) : escapeHtml(vars[part] ?? '')))
    .join('')
    .replaceAll('\n', '<br>')
}

const band = `<tr><td style="background:${C.band};padding:18px 28px;border-radius:16px 16px 0 0"><img src="cid:${LOGO_CID}" width="28" height="28" alt="Kovar" style="display:inline-block;border-radius:7px;vertical-align:middle;border:0"><span style="font-family:${MONO};font-weight:700;font-size:14px;letter-spacing:.28em;color:${C.onBand};vertical-align:middle;padding-left:12px">KOVAR</span></td></tr>`

function sheet(rows: Array<{ label: string; value: string }>): string {
  const cells = rows
    .map(
      (r, i) =>
        `<tr><td style="${LABEL};color:${C.muted};padding:13px 16px;width:38%;vertical-align:middle${i ? `;border-top:1px dashed ${C.line}` : ''}">${escapeHtml(r.label)}</td><td style="font-family:${SANS};font-size:15px;line-height:1.4;color:${C.ink};padding:13px 16px;vertical-align:middle${i ? `;border-top:1px dashed ${C.line}` : ''}">${escapeHtml(r.value)}</td></tr>`,
    )
    .join('')
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;background:${C.sheet};border:1px dashed ${C.line};border-radius:12px;margin:8px 0 24px">${cells}</table>`
}

function button(link: string, label: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 10px"><tr><td align="center" style="background:${C.band};border-radius:12px"><a href="${escapeHtml(link)}" style="display:block;padding:16px 24px;font-family:${MONO};font-size:13px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:${C.onBand};text-decoration:none">${escapeHtml(label)}</a></td></tr></table><p style="margin:0 0 24px;font-family:${SANS};font-size:12px;line-height:1.5;color:${C.muted};word-break:break-all">Or open this link: <a href="${escapeHtml(link)}" style="color:${C.muted}">${escapeHtml(link)}</a></p>`
}

/**
 * The body as plain text and as HTML. Blank lines split paragraphs; a paragraph that only held
 * placeholders that came out empty goes away; a line that is just {{link}} becomes a button in the
 * HTML (with `facts` as a sheet above it); a paragraph that is just {{note}} is set apart as a quote.
 * Every filled-in value is escaped there.
 */
export function renderBody(
  body: string,
  vars: Record<string, string>,
  opts: {
    linkLabel?: string
    /** An email to a contact: the link that stops the studio's emails, in the footer. */
    unsubscribeUrl?: string | undefined
    heading?: TemplateKind['heading']
    facts?: TemplateKind['facts']
  } = {},
): { text: string; html: string } {
  const link = vars.link ?? ''
  const fill = (s: string) => s.replace(PLACEHOLDER, (_, k: string) => vars[k] ?? '')
  const facts = (opts.facts ?? []).map((f) => ({ label: f.label, value: fill(f.value).trim() })).filter((f) => f.value)
  const paras = body
    .replaceAll('\r\n', '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => fill(p).trim() !== '')
  const isLink = (p: string) => /^\{\{\s*link\s*\}\}$/.test(p) && !!link
  const hasButton = paras.some(isLink)

  const factsText = facts.map((f) => `${f.label}: ${f.value}`).join('\n')
  const textParas = paras.flatMap((p) => (isLink(p) && factsText ? [factsText, fill(p)] : [fill(p)]))
  if (!hasButton && factsText) textParas.push(factsText)

  const html = paras
    .map((p) => {
      if (isLink(p)) return `${facts.length ? sheet(facts) : ''}${button(link, fill(opts.linkLabel ?? 'Open Kovar'))}`
      if (/^\{\{\s*note\s*\}\}$/.test(p))
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr><td style="border-left:3px solid ${C.sage};background:${C.sheet};padding:14px 18px;border-radius:0 10px 10px 0">${vars.inviter ? `<p style="margin:0 0 6px;${LABEL};color:${C.sage}">A note from ${escapeHtml(vars.inviter)}</p>` : ''}<p style="margin:0;font-family:${SANS};font-size:15px;line-height:1.6;font-style:italic;color:${C.text}">${inline(p, vars)}</p></td></tr></table>`
      return `<p style="margin:0 0 16px;font-family:${SANS};font-size:15px;line-height:1.65;color:${C.text}">${inline(p, vars)}</p>`
    })
    .join('\n')
  const heading = opts.heading
    ? `<p style="margin:0 0 6px;${LABEL};color:${C.sage}">${escapeHtml(fill(opts.heading.kicker))}</p><h1 style="margin:0 0 22px;font-family:${SANS};font-size:28px;line-height:1.2;font-weight:700;letter-spacing:-.02em;color:${C.ink}">${escapeHtml(fill(opts.heading.title))}</h1>`
    : ''
  const trailingSheet = !hasButton && facts.length ? sheet(facts) : ''

  // Who it's from (the organization) and the app it works in, below the card.
  const org = vars.org ?? ''
  const footer = org ? `Sent by ${org}, whose team works in Kovar.` : 'Sent from Kovar, your team’s app.'
  const stop = opts.unsubscribeUrl
    ? {
        text: `\nNo more emails from ${org || 'us'}: ${opts.unsubscribeUrl}`,
        html: `<br><a href="${escapeHtml(opts.unsubscribeUrl)}" style="color:${C.muted}">Unsubscribe</a> from ${escapeHtml(org || 'these')} emails.`,
      }
    : { text: '', html: '' }
  return {
    text: `${textParas.join('\n\n')}\n\n--\n${footer}${stop.text}`,
    html: `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"></head><body style="margin:0;padding:0;background:${C.canvas}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.canvas}"><tr><td align="center" style="padding:32px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${C.card};border:1px solid ${C.line};border-radius:16px">${band}<tr><td style="padding:30px 28px 10px">${heading}${html}${trailingSheet}</td></tr></table><p style="max-width:560px;margin:18px auto 0;font-family:${SANS};font-size:12px;line-height:1.6;color:${C.muted};text-align:center">${escapeHtml(footer)}${stop.html}</p></td></tr></table></body></html>`,
  }
}
