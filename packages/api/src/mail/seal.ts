// Secrets kovar keeps in its database (the SMTP password) are sealed with AES-256-GCM under a key
// that lives in its own file next to the database: a copy of the database alone doesn't give them
// away. The key is made on first use, readable by kovar's user only.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const PREFIX = 'v1:'

/** The sealing key in `dir` (secret.key), made the first time. */
export function secretKey(dir: string): Buffer {
  const file = path.join(dir, 'secret.key')
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('base64'), { mode: 0o600, flag: 'wx' })
  const key = Buffer.from(readFileSync(file, 'utf8').trim(), 'base64')
  if (key.length !== 32) throw new Error(`${file} is not a kovar key: 32 random bytes, base64`)
  return key
}

export function seal(text: string, key: Buffer): string {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', key, iv)
  const data = Buffer.concat([c.update(text, 'utf8'), c.final()])
  return PREFIX + Buffer.concat([iv, c.getAuthTag(), data]).toString('base64')
}

/** The text back, or null when it wasn't sealed with this key (or was tampered with). */
export function unseal(sealed: string, key: Buffer): string | null {
  if (!sealed.startsWith(PREFIX)) return null
  const raw = Buffer.from(sealed.slice(PREFIX.length), 'base64')
  try {
    const d = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12))
    d.setAuthTag(raw.subarray(12, 28))
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8')
  } catch {
    return null
  }
}
