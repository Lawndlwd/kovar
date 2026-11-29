import type { ContactInput } from '../types/outreach'

// Contacts pasted in to import: a spreadsheet's CSV (with a header row naming the columns), or one
// person per line ("Sam Lee <sam@example.com>", "sam@example.com", "Sam Lee, sam@example.com").

const EMAIL = /[^\s<>,;"]+@[^\s<>,;"]+\.[^\s<>,;"]+/

/** Splits one CSV line into its cells (quotes may hold commas, "" is a quote). */
function cells(line: string): string[] {
  const out: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',' || ch === ';' || ch === '\t') {
      out.push(cell.trim())
      cell = ''
    } else cell += ch
  }
  out.push(cell.trim())
  return out
}

const HEADERS: Record<string, keyof ContactInput> = {
  email: 'email',
  'e-mail': 'email',
  mail: 'email',
  name: 'name',
  'full name': 'name',
  company: 'company',
  organization: 'company',
  organisation: 'company',
  tags: 'tags',
  tag: 'tags',
  note: 'note',
  notes: 'note',
}

/** The contacts in pasted text; lines without an address are left out. */
export function parseContacts(text: string): ContactInput[] {
  const lines = text
    .replaceAll('\r\n', '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const first = lines[0]
  if (first === undefined) return []
  const header = cells(first).map((h) => HEADERS[h.toLowerCase()])
  if (header.includes('email')) {
    return lines.slice(1).flatMap((line) => {
      const c: ContactInput = { email: '' }
      cells(line).forEach((v, i) => {
        const key = header[i]
        if (!key || !v) return
        if (key === 'tags')
          c.tags = v
            .split(/[|/]/)
            .map((x) => x.trim())
            .filter(Boolean)
        else c[key] = v
      })
      return EMAIL.test(c.email) ? [c] : []
    })
  }
  return lines.flatMap((line) => {
    const email = EMAIL.exec(line)?.[0]
    if (!email) return []
    const name = line
      .replace(email, '')
      .replaceAll(/[<>"]/g, '')
      .replaceAll(/^[\s,;]+|[\s,;]+$/g, '')
      .trim()
    return [{ email, ...(name ? { name } : {}) }]
  })
}
