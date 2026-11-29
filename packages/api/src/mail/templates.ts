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
      '{{inviter}} invited you to join the {{org}} team as {{role}}, in its {{workspace}} studio.',
      '',
      '{{note}}',
      '',
      '{{link}}',
      '',
      'The team works together in Kovar. Open the link on your phone or computer and create a passkey: there is no password to remember. The link works once, until {{expires}}.',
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
  },
  {
    kind: 'test',
    label: 'Test email',
    subject: '{{org}} can send email',
    body: 'Hi {{name}},\n\nThis is a test from {{org}}: email is set up and working.',
    placeholders: [{ key: 'name', means: 'who sent the test' }, ORG],
    sample: { name: 'Alex', org: 'Acme Studio' },
    linkLabel: 'Open Kovar',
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

/** Kovar's logo: its app icon (sent inside the email, see logo.ts) and KOVAR. */
const WORDMARK = `<p style="margin:0 0 28px"><img src="cid:${LOGO_CID}" width="28" height="28" alt="Kovar" style="border-radius:7px;vertical-align:middle;margin-right:10px"><span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:700;font-size:15px;letter-spacing:.24em;color:#1b1b16;vertical-align:middle">KOVAR</span></p>`

const escapeHtml = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

/**
 * The body as plain text and as HTML. Blank lines split paragraphs; a paragraph that only held
 * placeholders that came out empty goes away; a line that is just {{link}} becomes a button in the
 * HTML. Every filled-in value is escaped there.
 */
export function renderBody(
  body: string,
  vars: Record<string, string>,
  linkLabel = 'Open Kovar',
): { text: string; html: string } {
  const link = vars.link ?? ''
  const paras = body
    .replaceAll('\r\n', '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.replace(PLACEHOLDER, (_, k: string) => vars[k] ?? '').trim() !== '')
  const text = paras.map((p) => p.replace(PLACEHOLDER, (_, k: string) => vars[k] ?? '')).join('\n\n')
  const html = paras
    .map((p) => {
      if (/^\{\{\s*link\s*\}\}$/.test(p) && link)
        return `<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#273918;color:#F4F7EC;text-decoration:none;font-weight:600">${escapeHtml(fillSubject(linkLabel, vars))}</a></p>`
      const parts = p.split(PLACEHOLDER)
      // split with a capture group alternates text and placeholder names.
      const inner = parts
        .map((part, i) => (i % 2 === 0 ? escapeHtml(part) : escapeHtml(vars[part] ?? '')))
        .join('')
        .replaceAll('\n', '<br>')
      return `<p style="margin:0 0 16px">${inner}</p>`
    })
    .join('\n')
  // Who it's from (the organization) and the app it works in, below the words.
  const org = vars.org ?? ''
  const footer = org ? `Sent by ${org}, whose team works in Kovar.` : 'Sent from Kovar, your team’s app.'
  return {
    text: `${text}\n\n--\n${footer}`,
    html: `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:15px;line-height:1.5;color:#1b1b16;max-width:560px">${WORDMARK}${html}<p style="margin:32px 0 0;padding-top:16px;border-top:1px solid #e4e6dc;font-size:12px;color:#6b6b63">${escapeHtml(footer)}</p></div>`,
  }
}
