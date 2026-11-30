import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { SETTING_NAMES } from '@kovar/jobs'
import { CLI_SETTING_NAMES } from 'kovar-cli'
import { describe, expect, it } from 'vitest'

import { API_SETTING_NAMES, DEFAULT_FEATURES, readApiSettings } from './settings.js'

const S3 = {
  KOVAR_S3_ENDPOINT: 'https://s3.example.com',
  KOVAR_S3_REGION: 'eu',
  KOVAR_S3_ACCESS_KEY: 'a',
  KOVAR_S3_SECRET_KEY: 's',
}

describe('api settings', () => {
  it('runs without the AI, the voice or a bucket when nothing is set', () => {
    const s = readApiSettings({})
    expect(s.features).toEqual({ ...DEFAULT_FEATURES, ai: false, voice: false })
    expect(s.ai).toBeUndefined()
    expect(s.voice).toBeUndefined()
    expect('dir' in s.library).toBe(true)
    expect(s.port).toBe(3001)
  })

  it('gives the voice only with the AI and a Gemini key', () => {
    expect(readApiSettings({ GEMINI_API_KEY: 'g' }).features.voice).toBe(false)
    expect(readApiSettings({ GEMINI_API_KEY: 'g', OPENCODE_PASSWORD: 'p' }).features).toMatchObject({
      ai: true,
      voice: true,
    })
  })

  it('reads lists and numbers', () => {
    const s = readApiSettings({ KOVAR_PLATFORMS: 'youtube, twitch', KOVAR_NUMBERS_CHECKPOINTS: '1,48', PORT: '8080' })
    expect(s.features.platforms).toEqual(['youtube', 'twitch'])
    expect(s.features.checkpoints).toEqual([1, 48])
    expect(s.port).toBe(8080)
  })

  it('uses the bucket only with all its settings', () => {
    expect('bucket' in readApiSettings({ ...S3, KOVAR_S3_BUCKET: 'media' }).library).toBe(true)
    expect(() => readApiSettings({ KOVAR_S3_BUCKET: 'media' })).toThrow('KOVAR_S3_ENDPOINT')
  })

  it('refuses a wrong value, naming the setting', () => {
    expect(() => readApiSettings({ PORT: '99999' })).toThrow('PORT')
    expect(() => readApiSettings({ KOVAR_NUMBERS_CHECKPOINTS: '24,soon' })).toThrow('KOVAR_NUMBERS_CHECKPOINTS')
  })
})

describe('.env.example', () => {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const example = readFileSync(path.resolve(here, '../../../.env.example'), 'utf8')
  const listed = new Set([...example.matchAll(/^([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]))
  /** Read by Docker Compose or the image, not by kovar's code. */
  const DOCKER = new Set([
    'WORKSPACES_HOST_DIR',
    'COMPOSE_PROFILES',
    'KOVAR_PUBLISH',
    'CLOUDFLARE_TUNNEL_TOKEN',
    'OPENCODE_LOG_LEVEL',
  ])
  /** Set by the image itself. */
  const IMAGE = new Set(['NODE_ENV'])
  const read = new Set([...SETTING_NAMES, ...API_SETTING_NAMES, ...CLI_SETTING_NAMES])

  it('lists every setting kovar reads', () => {
    expect([...read].filter((n) => !listed.has(n) && !IMAGE.has(n))).toEqual([])
  })

  it('lists only settings something reads', () => {
    expect([...listed].filter((n) => n && !read.has(n) && !DOCKER.has(n))).toEqual([])
  })

  it('names every setting sign-in and the bucket read', () => {
    const sources = ['auth/config.ts', 'media/s3.ts'].map((f) => readFileSync(path.join(here, f), 'utf8')).join('\n')
    const names = new Set([...sources.matchAll(/\b(?:env\.)?((?:KOVAR|CF|APP|NODE)_[A-Z0-9_]+)\b/g)].map((m) => m[1]))
    expect([...names].filter((n) => n && !read.has(n))).toEqual([])
  })
})
