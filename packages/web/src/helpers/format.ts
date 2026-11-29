// Text shown in the UI.

import { numberLocale, language } from '../i18n/t'

/** 12400 → "12,400" in English, "12 400" in French: a count as the app's language writes it. */
export const formatNumber = (n: number) => n.toLocaleString(numberLocale)

/** A readable message for anything thrown. */
export const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : String(err))

/** A run's length: "42s", "3m 05s"; "—" when unknown. */
export function formatDuration(ms?: number): string {
  if (!ms) return '—'
  const s = Math.round(ms / 1000)
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`
}

/** "Ada Lovelace" → "AL"; "?" when there is nothing to take. */
export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toLocaleUpperCase(language) || '?'
  )
}

/** Seconds into a video as people say it: 7 → "0:07", 75.4 → "1:15". */
export function timecode(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

/** A video's shape as people say it: 1080×1920 → "9:16"; an odd size → "1:1.78". */
export function aspectRatio(w: number, h: number): string {
  if (!w || !h) return ''
  const g = gcd(w, h)
  const r = `${w / g}:${h / g}`
  return r.length > 6 ? (w > h ? `${(w / h).toFixed(2)}:1` : `1:${(h / w).toFixed(2)}`) : r
}
