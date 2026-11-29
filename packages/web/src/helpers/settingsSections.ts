// The one Settings page: every section, in groups, and who sees which. /w/:ws/settings/:section.

export type SettingsSection =
  | 'general'
  | 'security'
  | 'studio'
  | 'channels'
  | 'pipeline'
  | 'series'
  | 'contacts'
  | 'emails'
  | 'agents'
  | 'storage'
  | 'people'
  | 'mail'
  | 'ai'

export type SettingsGroup = 'you' | 'studio' | 'team' | 'server'

/** The menu, in order. */
const SETTINGS_MENU: ReadonlyArray<{ group: SettingsGroup; sections: readonly SettingsSection[] }> = [
  { group: 'you', sections: ['general', 'security'] },
  {
    group: 'studio',
    sections: ['studio', 'channels', 'pipeline', 'series', 'contacts', 'emails', 'agents', 'storage'],
  },
  { group: 'team', sections: ['people'] },
  { group: 'server', sections: ['mail', 'ai'] },
]

/** What decides which sections someone sees. */
export type SettingsAccess = {
  /** The workspace is a studio and they may change its settings (owner, producer). */
  configureStudio: boolean
  /** They own this kovar (mail, the AI server). */
  owner: boolean
  /** The AI is on. */
  ai: boolean
}

function sees(section: SettingsSection, a: SettingsAccess): boolean {
  switch (section) {
    case 'general':
    case 'security':
    case 'people':
      return true
    case 'studio':
    case 'channels':
    case 'pipeline':
    case 'series':
    case 'contacts':
    case 'emails':
    case 'agents':
    case 'storage':
      return a.configureStudio
    case 'mail':
      return a.owner
    case 'ai':
      return a.owner && a.ai
  }
}

/** The menu someone sees: their sections only, empty groups left out. */
export function settingsMenu(a: SettingsAccess): Array<{ group: SettingsGroup; sections: SettingsSection[] }> {
  return SETTINGS_MENU.map((g) => ({ group: g.group, sections: g.sections.filter((s) => sees(s, a)) })).filter(
    (g) => g.sections.length > 0,
  )
}

/** Where Settings opens: the studio's settings for those who run it, else their own. */
export const landingSection = (a: SettingsAccess): SettingsSection => (a.configureStudio ? 'studio' : 'general')

/** Sections that had another name on the old pages (a studio's Members and Roles, the app's Team…). */
const OLD_NAMES: Record<string, SettingsSection> = {
  team: 'people',
  members: 'people',
  roles: 'people',
  connections: 'agents',
}

const ALL = new Set<string>(SETTINGS_MENU.flatMap((g) => g.sections))

const isSection = (v: string): v is SettingsSection => ALL.has(v)

/** A section from an address, old names included; undefined when there is no such section. */
export function sectionFrom(id: string | undefined): SettingsSection | undefined {
  if (!id) return undefined
  if (isSection(id)) return id
  return OLD_NAMES[id]
}
