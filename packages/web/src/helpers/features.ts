import { z } from 'zod'

import type { Features } from '../types/features'

// The server writes what's on into window.__KOVAR__ (index.html loads /kovar/api/config.js before the
// app), so text and menus built when a module loads already know. Outside a browser (tests), or if the
// script didn't load, everything is on with kovar's usual lists.

const DEFAULTS: Features = {
  ai: true,
  voice: true,
  platforms: ['youtube', 'tiktok', 'instagram', 'facebook', 'x', 'threads', 'linkedin', 'podcast', 'blog'],
  checkpoints: [24, 72, 168],
}

const FeaturesSchema = z.object({
  ai: z.boolean(),
  voice: z.boolean(),
  platforms: z.array(z.string()),
  checkpoints: z.array(z.number().int().positive()).min(1),
})

/** Reads what the server sent; anything missing or malformed leaves the defaults. */
export function readFeatures(raw: unknown): Features {
  const parsed = FeaturesSchema.safeParse(raw)
  return parsed.success ? parsed.data : DEFAULTS
}

export const FEATURES: Features = readFeatures(
  typeof window === 'undefined' ? undefined : Reflect.get(window, '__KOVAR__'),
)
