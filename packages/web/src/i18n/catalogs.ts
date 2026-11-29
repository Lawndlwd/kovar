import ar from '../locales/ar.json'
import en from '../locales/en.json'
import fr from '../locales/fr.json'
import tr from '../locales/tr.json'
import type { Catalog, Language } from '../types/i18n'

/** Every catalog, bundled: the language is known before the first render, so text never flashes. */
export const CATALOGS: Record<Language, Catalog> = { en, fr, ar, tr }

/** The languages offered in Settings, each named in its own language. */
export const LANGUAGES: ReadonlyArray<{ code: Language; name: string }> = [
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'Français' },
  { code: 'ar', name: 'العربية' },
  { code: 'tr', name: 'Türkçe' },
]

/** The localStorage key of the Settings › General language choice (`auto`: follow the browser). */
export const LANGUAGE_PREF = 'kovar:language'
