import { t, language } from '../i18n/t'

/** When someone was last here, as the members table says it: "Now", "12 min ago", "3 h ago", "2 d ago", "Never". */
export function seenLabel(at: number | null, now: Date): string {
  if (at === null) return t('helpers.members.never')
  const mins = Math.floor((now.getTime() - at) / 60_000)
  if (mins < 5) return t('helpers.members.now')
  if (mins < 60) return t('helpers.members.minutesAgo', { minutes: mins })
  const hours = Math.floor(mins / 60)
  if (hours < 24) return t('helpers.members.hoursAgo', { hours })
  return t('helpers.members.daysAgo', { days: Math.floor(hours / 24) })
}

/** Their passkeys, as the members table says it: "2 · Mac, phone", "1", or "None". */
export function passkeysLabel(names: string[]): string {
  if (names.length === 0) return t('helpers.members.none')
  const named = names.map((n) => n.trim()).filter(Boolean)
  return named.length > 0 ? `${names.length} · ${named.join(', ')}` : String(names.length)
}

/** The two letters on an agent's tile: "CC" for "Claude Code · Mac", "SC" for "script". */
export function agentGlyph(name: string): string {
  const words = name
    .split(/[\s·\-_]+/)
    .map((w) => w.trim())
    .filter(Boolean)
  const letters = words.length > 1 ? `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}` : name.slice(0, 2)
  return letters.toLocaleUpperCase(language)
}
