import { z } from 'zod'

// Every setting the shared code reads, in one place: the environment, checked once, with its
// default. The api, the scheduler, the MCP servers and the opencode plugin all read through here.
// Every name is listed in .env.example (a test keeps the two in step).

/** An optional text setting: empty and blank count as not set. */
const text = z
  .string()
  .optional()
  .transform((v) => v?.trim() || undefined)

const url = text.refine((v) => v === undefined || URL.canParse(v), { message: 'must be a URL' })

const positive = (fallback: number) =>
  text
    .transform((v) => (v === undefined ? fallback : Number(v)))
    .refine((n) => Number.isFinite(n) && n > 0, { message: 'must be a positive number' })

const SettingsSchema = z
  .object({
    APP_URL: url,
    WORKSPACES_ROOT: text,
    TZ: text,
    OPENCODE_URL: url,
    OPENCODE_PASSWORD: text,
    KOVAR_API_INTERNAL_URL: url,
    KOVAR_INTERNAL_TOKEN: text,
    JOB_DEFAULT_AGENT: text,
    JOB_TIMEOUT_MIN: positive(30),
    NTFY_URL: url,
    NTFY_TOPIC: text,
    NTFY_TOKEN: text,
    NOTIFY_WEBHOOK_URL: url,
    KOVAR_URL: url,
    KOVAR_AGENT_KEY: text,
    CF_ACCESS_CLIENT_ID: text,
    CF_ACCESS_CLIENT_SECRET: text,
  })
  .refine((s) => !s.NTFY_TOPIC || s.NTFY_URL, {
    message: 'NTFY_TOPIC needs NTFY_URL (your ntfy server, e.g. https://ntfy.sh)',
    path: ['NTFY_URL'],
  })

/** Every setting read here (.env.example lists them all). */
export const SETTING_NAMES = Object.keys(SettingsSchema.shape)

export type Settings = {
  /** The address people open kovar at (links in notifications). */
  appUrl?: string | undefined
  workspacesRoot?: string | undefined
  timezone?: string | undefined
  /** The AI server, when the AI is on (OPENCODE_PASSWORD set). */
  ai?: { url: string; password: string } | undefined
  /** How the AI's tools reach the api's internal port. */
  internal: { url: string; token?: string | undefined }
  jobs: { defaultAgent: string; timeoutMin: number }
  notify: {
    ntfy?: { url: string; topic: string; token?: string | undefined } | undefined
    webhook?: string | undefined
  }
  /** An agent working from outside kovar (Claude Code on a computer): its address and key. */
  agent?: { url: string; key: string; access?: { clientId: string; clientSecret: string } | undefined } | undefined
}

const strip = (u: string) => u.replace(/\/+$/, '')

/** Reads and checks the settings; a wrong value throws, naming the setting. */
export function readSettings(env: NodeJS.ProcessEnv = process.env): Settings {
  const parsed = SettingsSchema.safeParse(env)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`kovar settings: ${issues}`)
  }
  const e = parsed.data
  const password = e.OPENCODE_PASSWORD
  return {
    appUrl: e.APP_URL && strip(e.APP_URL),
    workspacesRoot: e.WORKSPACES_ROOT,
    timezone: e.TZ,
    ai: password ? { url: strip(e.OPENCODE_URL ?? 'http://127.0.0.1:4096'), password } : undefined,
    internal: { url: strip(e.KOVAR_API_INTERNAL_URL ?? 'http://127.0.0.1:3002'), token: e.KOVAR_INTERNAL_TOKEN },
    jobs: { defaultAgent: e.JOB_DEFAULT_AGENT ?? 'job', timeoutMin: e.JOB_TIMEOUT_MIN },
    notify: {
      ntfy:
        e.NTFY_URL && e.NTFY_TOPIC ? { url: strip(e.NTFY_URL), topic: e.NTFY_TOPIC, token: e.NTFY_TOKEN } : undefined,
      webhook: e.NOTIFY_WEBHOOK_URL,
    },
    agent:
      e.KOVAR_URL && e.KOVAR_AGENT_KEY
        ? {
            url: strip(e.KOVAR_URL),
            key: e.KOVAR_AGENT_KEY,
            access:
              e.CF_ACCESS_CLIENT_ID && e.CF_ACCESS_CLIENT_SECRET
                ? { clientId: e.CF_ACCESS_CLIENT_ID, clientSecret: e.CF_ACCESS_CLIENT_SECRET }
                : undefined,
          }
        : undefined,
  }
}

/** Whether kovar runs with its AI: an AI server to talk to (OPENCODE_PASSWORD set). */
export const aiEnabled = (s: Settings = readSettings()) => s.ai !== undefined
