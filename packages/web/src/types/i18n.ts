import type en from '../locales/en.json'

/** The English catalog is the source: its shape is every key the app may ask for. */
type Messages = typeof en

/** A message that changes with a number: `{ "one": "{count} piece", "other": "{count} pieces" }`. */
type PluralForms = { other: string }

type Join<P extends string, K extends string> = P extends '' ? K : `${P}.${K}`

type KeysOf<T, P extends string, Want extends 'text' | 'plural'> = {
  [K in keyof T & string]: T[K] extends string
    ? Want extends 'text'
      ? Join<P, K>
      : never
    : T[K] extends PluralForms
      ? Want extends 'plural'
        ? Join<P, K>
        : never
      : KeysOf<T[K], Join<P, K>, Want>
}[keyof T & string]

/** A plain message: `t('common.save')`. */
export type TextKey = KeysOf<Messages, '', 'text'>

/** A message with plural forms, picked by `count`: `t('shell.sidebar.studioChannels', { count: 3 })`. */
export type PluralKey = KeysOf<Messages, '', 'plural'>

/** Values for `{name}` placeholders. */
export type MessageParams = Record<string, string | number>

type DeepPartial<T> = { [K in keyof T]?: T[K] extends string ? string : DeepPartial<T[K]> }

/** Another language's catalog: any subset of the English keys; the rest falls back to English. */
export type Catalog = DeepPartial<Messages>

/** A language the app can be shown in. */
export type Language = 'en' | 'fr' | 'ar' | 'tr'

/** The Settings › General choice: a language, or whatever the browser prefers. */
export type LanguageChoice = Language | 'auto'
