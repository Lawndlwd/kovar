import { LANGUAGE_PREF } from '../i18n/catalogs'
import type { LanguageChoice } from '../types/i18n'
import { usePref } from './usePref'

/**
 * The Settings › General language choice. Choosing reloads the page: the app reads its language once
 * at load, so every text (option lists built at module load included) switches together.
 */
export function useLanguage(): [LanguageChoice, (next: LanguageChoice) => void] {
  const [choice, setChoice] = usePref<LanguageChoice>(LANGUAGE_PREF, 'auto')
  return [
    choice,
    (next) => {
      if (next === choice) return
      setChoice(next)
      window.location.reload()
    },
  ]
}
