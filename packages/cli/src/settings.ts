import { homedir } from 'node:os'
import path from 'node:path'

import { z } from 'zod'

// Every setting the `kovar` command reads, in one place: the environment, checked once, with its
// default. Every name is listed in kovar's .env.example (a test keeps the two in step).

const text = z
  .string()
  .optional()
  .transform((v) => v?.trim() || undefined)

const url = text.refine((v) => v === undefined || URL.canParse(v), { message: 'must be a URL' })

const SettingsSchema = z.object({
  KOVAR_URL: url,
  KOVAR_AGENT_KEY: text,
  CF_ACCESS_CLIENT_ID: text,
  CF_ACCESS_CLIENT_SECRET: text,
  KOVAR_CREDENTIALS: text,
})

/** Every setting read here. */
export const CLI_SETTING_NAMES = Object.keys(SettingsSchema.shape)

export type CliSettings = {
  /** kovar's address (KOVAR_URL): where `kovar login` signs in by default. */
  url?: string | undefined
  /** A studio key (Studio settings › Agents) with its address, instead of `kovar login`. */
  key?: { url: string; key: string } | undefined
  /** A Cloudflare Access service token, when Access is in front of kovar. */
  access?: { clientId: string; clientSecret: string } | undefined
  /** Where `kovar login` keeps its sign-in (default ~/.config/kovar/credentials.json). */
  credentials: string
}

const strip = (u: string) => u.replace(/\/+$/, '')

/** Reads and checks the settings; a wrong value throws, naming the setting. */
export function readCliSettings(env: NodeJS.ProcessEnv = process.env): CliSettings {
  const parsed = SettingsSchema.safeParse(env)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`kovar settings: ${issues}`)
  }
  const e = parsed.data
  return {
    url: e.KOVAR_URL && strip(e.KOVAR_URL),
    key: e.KOVAR_URL && e.KOVAR_AGENT_KEY ? { url: strip(e.KOVAR_URL), key: e.KOVAR_AGENT_KEY } : undefined,
    access:
      e.CF_ACCESS_CLIENT_ID && e.CF_ACCESS_CLIENT_SECRET
        ? { clientId: e.CF_ACCESS_CLIENT_ID, clientSecret: e.CF_ACCESS_CLIENT_SECRET }
        : undefined,
    credentials: e.KOVAR_CREDENTIALS ?? path.join(homedir(), '.config', 'kovar', 'credentials.json'),
  }
}
