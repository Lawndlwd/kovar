import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { readSettings, type Settings } from '@kovar/jobs'
import { z } from 'zod'

import { s3FromEnv, type S3Settings } from './media/s3.js'

// The api's own settings (the shared ones come from @kovar/jobs), read once at start-up. Every name
// is listed in .env.example; a wrong value stops the api with a message naming it. Sign-in
// (APP_URL, KOVAR_DATA_DIR, CF_ACCESS_*) is read by auth/config.ts.

const repo = (rel: string) => fileURLToPath(new URL(`../../../${rel}`, import.meta.url))

const text = z
  .string()
  .optional()
  .transform((v) => v?.trim() || undefined)

const positive = (fallback: number) =>
  text
    .transform((v) => (v === undefined ? fallback : Number(v)))
    .refine((n) => Number.isFinite(n) && n > 0, { message: 'must be a positive number' })

const port = (fallback: number) =>
  positive(fallback).refine((n) => Number.isInteger(n) && n < 65_536, { message: 'must be a port number' })

/** A comma-separated list, or `fallback` when not set. */
const list = (fallback: string[]) =>
  text.transform((v) =>
    v === undefined
      ? fallback
      : v
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
  )

const flag = text.transform((v) => v === '1' || v === 'true')

/** Everything on, kovar's usual lists: what tests and a bare createApp get. */
export const DEFAULT_FEATURES: Features = {
  ai: true,
  voice: false,
  platforms: ['youtube', 'tiktok', 'instagram', 'facebook', 'x', 'threads', 'linkedin', 'podcast', 'blog'],
  checkpoints: [24, 72, 168],
}

const ApiSchema = z.object({
  NODE_ENV: text,
  PORT: port(3001),
  KOVAR_INTERNAL_PORT: port(3002),
  KOVAR_INSECURE_DEV: flag,
  KOVAR_DEV_DB: text,
  KOVAR_S3_BUCKET: text,
  KOVAR_MEDIA_DIR: text,
  KOVAR_MAX_UPLOAD_MB: positive(5120),
  KOVAR_UPLOAD_LINK_MIN: positive(60),
  KOVAR_MAIL_DAILY_LIMIT: positive(300),
  WEB_DIST: text,
  KOVAR_OPENCODE_CONFIG: text,
  KOVAR_SKILLS_DIR: text,
  KOVAR_SEARCH_MODEL: text,
  GEMINI_API_KEY: text,
  KOVAR_VOICE_MODEL: text,
  KOVAR_VOICE: text,
  KOVAR_VOICE_SEARCH: flag,
  KOVAR_WATCH_IGNORE: text,
  KOVAR_PLATFORMS: list(DEFAULT_FEATURES.platforms),
  KOVAR_NUMBERS_CHECKPOINTS: list(DEFAULT_FEATURES.checkpoints.map(String)),
})

/** Every api setting: these, those of @kovar/jobs, and sign-in's and the bucket's (auth/config.ts, media/s3.ts). */
export const API_SETTING_NAMES = [
  ...Object.keys(ApiSchema.shape),
  'APP_URL',
  'KOVAR_DATA_DIR',
  'CF_ACCESS_TEAM_DOMAIN',
  'CF_ACCESS_AUD',
  'CF_ACCESS_EMAIL',
  'KOVAR_S3_ENDPOINT',
  'KOVAR_S3_REGION',
  'KOVAR_S3_ACCESS_KEY',
  'KOVAR_S3_SECRET_KEY',
]

export type ApiSettings = {
  shared: Settings
  production: boolean
  port: number
  internalPort: number
  /** No sign-in, localhost only (`pnpm dev:preview`). Refused in production. */
  insecureDev: boolean
  devDb: string
  /** Studio Library files: an S3-compatible bucket, else this server's disk. */
  library: { s3: S3Settings; bucket: string } | { dir: string }
  maxUploadBytes: number
  /** At most this many emails a studio sends its contacts in 24 hours. */
  mailDailyLimit: number
  uploadLinkSeconds: number
  webDist: string
  /** What the web app is told (see /kovar/api/config.js). */
  features: Features
  ai?:
    | {
        configPath: string
        skillsDir: string
        searchModel?: string | undefined
      }
    | undefined
  voice?: { key: string; model?: string | undefined; voice?: string | undefined; search: boolean } | undefined
  watchIgnore: string
}

/** What the web app may show: read by the browser before the app loads. */
export type Features = {
  ai: boolean
  voice: boolean
  /** Platforms offered when setting up a channel (any other can be typed). */
  platforms: string[]
  /** When a live post's numbers are read, in hours after posting. */
  checkpoints: number[]
}

export function readApiSettings(env: NodeJS.ProcessEnv = process.env): ApiSettings {
  const shared = readSettings(env)
  const parsed = ApiSchema.safeParse(env)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`kovar settings: ${issues}`)
  }
  const e = parsed.data
  const checkpoints = e.KOVAR_NUMBERS_CHECKPOINTS.map(Number)
  if (!checkpoints.length || checkpoints.some((h) => !Number.isInteger(h) || h <= 0))
    throw new Error('kovar settings: KOVAR_NUMBERS_CHECKPOINTS: whole hours, comma-separated (e.g. 24,72,168)')
  const s3 = s3FromEnv(env)
  if (e.KOVAR_S3_BUCKET && !s3)
    throw new Error(
      'kovar settings: KOVAR_S3_BUCKET needs KOVAR_S3_ENDPOINT, KOVAR_S3_REGION, KOVAR_S3_ACCESS_KEY and KOVAR_S3_SECRET_KEY',
    )
  const ai = shared.ai
    ? {
        configPath: e.KOVAR_OPENCODE_CONFIG ?? repo('data/opencode/config/opencode/opencode.json'),
        skillsDir: e.KOVAR_SKILLS_DIR ?? repo('ai-server/skills'),
        searchModel: e.KOVAR_SEARCH_MODEL,
      }
    : undefined
  // The voice's tools (web lookups, background agents) are the AI's: no AI, no voice.
  const voice =
    ai && e.GEMINI_API_KEY
      ? { key: e.GEMINI_API_KEY, model: e.KOVAR_VOICE_MODEL, voice: e.KOVAR_VOICE, search: e.KOVAR_VOICE_SEARCH }
      : undefined
  return {
    shared,
    production: e.NODE_ENV === 'production',
    port: e.PORT,
    internalPort: e.KOVAR_INTERNAL_PORT,
    insecureDev: e.KOVAR_INSECURE_DEV,
    devDb: e.KOVAR_DEV_DB ?? repo('data/auth/kovar-insecure.db'),
    library:
      s3 && e.KOVAR_S3_BUCKET
        ? { s3, bucket: e.KOVAR_S3_BUCKET }
        : { dir: path.resolve(e.KOVAR_MEDIA_DIR ?? repo('data/media')) },
    maxUploadBytes: e.KOVAR_MAX_UPLOAD_MB * 1024 ** 2,
    mailDailyLimit: Math.floor(e.KOVAR_MAIL_DAILY_LIMIT),
    uploadLinkSeconds: Math.round(e.KOVAR_UPLOAD_LINK_MIN * 60),
    webDist: e.WEB_DIST ?? fileURLToPath(new URL('../../web/dist', import.meta.url)),
    features: { ai: Boolean(ai), voice: Boolean(voice), platforms: e.KOVAR_PLATFORMS, checkpoints },
    ai,
    voice,
    watchIgnore: e.KOVAR_WATCH_IGNORE ?? '',
  }
}
