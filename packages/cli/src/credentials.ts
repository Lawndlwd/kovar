import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { z } from 'zod'

import { parseJson } from './errors.js'

// What `kovar login` keeps on this computer: the address it signed in to and its token, in a file
// only its owner can read (like ~/.ssh). The token is the agent's alone; its member can revoke it in
// Settings at any time, and it expires on its own.

const CredentialsSchema = z.object({
  url: z.string().url(),
  token: z.string().startsWith('kva_'),
  connectionId: z.string(),
  /** Its name in kovar ("Claude Code · MacBook"). */
  name: z.string(),
  /** The member it acts as. */
  user: z.string(),
  expiresAt: z.number(),
  /** A Cloudflare Access service token, when Access is in front of kovar. */
  access: z.object({ clientId: z.string(), clientSecret: z.string() }).optional(),
})

export type Credentials = z.infer<typeof CredentialsSchema>

/** The saved sign-in, if there is one and it reads well. */
export function readCredentials(file: string): Credentials | undefined {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    return undefined
  }
  const parsed = CredentialsSchema.safeParse(parseJson(text))
  return parsed.success ? parsed.data : undefined
}

/** Saves a sign-in, readable by this computer's user only. */
export function writeCredentials(file: string, c: Credentials): void {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  writeFileSync(file, `${JSON.stringify(c, null, 2)}\n`, { mode: 0o600 })
  // An existing file keeps its old mode on write: make sure.
  chmodSync(file, 0o600)
}

export function removeCredentials(file: string): void {
  rmSync(file, { force: true })
}
