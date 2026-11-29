// The app's language, decided once at load, and `t()` to read its messages. Changing the language in
// Settings reloads the page, so text built at module load (option lists, labels) follows it too.

import { findMessage, resolveLanguage, templateParams, textDirection, translate } from '../helpers/i18n'
import { readPref } from '../shell/prefs'
import type { Language, MessageParams, PluralKey, TextKey } from '../types/i18n'
import { CATALOGS, LANGUAGE_PREF, LANGUAGES } from './catalogs'

const codes = LANGUAGES.map((l) => l.code)

/** The language the browser asks for, of those the app has (English when it has none of them). */
export const browserLanguage: Language =
  typeof window === 'undefined'
    ? 'en'
    : resolveLanguage('auto', navigator.languages.length > 0 ? navigator.languages : [navigator.language], [
        'en',
        ...codes,
      ])

/**
 * The language the app is shown in: the Settings choice, else the browser's. Outside a browser (tests,
 * scripts) there is neither, and the app reads English.
 */
export const language: Language =
  typeof window === 'undefined'
    ? 'en'
    : resolveLanguage(readPref(LANGUAGE_PREF, 'auto'), [browserLanguage], ['en', ...codes])

/** How numbers are written: English keeps "12,400" (en-US), other languages their own ("12 400"). */
export const numberLocale = language === 'en' ? 'en-US' : language

/** How times are written: English keeps the 24-hour "18:00" (en-GB), other languages their own. */
export const timeLocale = language === 'en' ? 'en-GB' : language

/** Dates and plain numbers shown in the browser's own format: English keeps the browser's (as before),
 * another language uses its own. */
export const displayLocale = language === 'en' ? undefined : language

/** Its writing direction. */
const direction = textDirection(language)

const chain = [
  { language, catalog: CATALOGS[language] },
  { language: 'en', catalog: CATALOGS.en },
]

/** The text of a message in the app's language, English where it has no translation yet. */
export function t(key: TextKey, params?: MessageParams): string
export function t(key: PluralKey, params: MessageParams & { count: number }): string
export function t(key: TextKey | PluralKey, params?: MessageParams): string {
  return translate(chain, key, params)
}

/** A plain message as written, placeholders and tags unfilled (for `Trans`). */
export const template = (key: TextKey): string => {
  const found = findMessage(chain, key)
  return typeof found?.message === 'string' ? found.message : key
}

// The server's messages, most specific first ("Unknown memory "{name}"" before "Unknown {what} "{file}"").
const serverMessages = Object.entries(CATALOGS.en.server ?? {})
  .flatMap(([key, text]) => (typeof text === 'string' ? [{ key, text }] : []))
  .toSorted((a, b) => b.text.replaceAll(/\{\w+\}/g, '').length - a.text.replaceAll(/\{\w+\}/g, '').length)

/**
 * A message the server sent (`{ error }`), in the app's language: it is matched against the English
 * `server.*` messages, values and all. One the catalog doesn't know comes back as sent.
 */
export function serverMessage(text: string): string {
  for (const { key, text: english } of serverMessages) {
    const params = templateParams(english, text)
    if (params) return translate(chain, `server.${key}`, params)
  }
  return text
}

/** Tells the page its language and direction, so the browser (and CSS) lay it out right to left when needed. */
export function applyLanguageToDocument() {
  document.documentElement.lang = language
  document.documentElement.dir = direction
}
