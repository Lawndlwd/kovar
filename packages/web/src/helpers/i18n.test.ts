import { describe, expect, it } from 'vitest'

import {
  interpolate,
  lookup,
  pluralForm,
  resolveLanguage,
  richParts,
  templateParams,
  textDirection,
  translate,
} from './i18n'

const en = {
  inbox: { empty: 'Nothing waits for you', hello: 'Hello {name}' },
  pieces: { count: { zero: 'No pieces', one: '{count} piece', other: '{count} pieces' } },
  days: { one: '{count} day', other: '{count} days' },
}
const fr = { inbox: { empty: 'Rien ne vous attend' }, days: { one: '{count} jour', other: '{count} jours' } }
const chain = [
  { language: 'fr', catalog: fr },
  { language: 'en', catalog: en },
]

describe('lookup', () => {
  it('finds a message by its dotted key', () => {
    expect(lookup(en, 'inbox.empty')).toBe('Nothing waits for you')
  })

  it('finds plural forms as a whole', () => {
    expect(lookup(en, 'days')).toEqual({ one: '{count} day', other: '{count} days' })
  })

  it('finds nothing for a missing key or a group', () => {
    expect(lookup(en, 'inbox.missing')).toBeUndefined()
    expect(lookup(en, 'inbox')).toBeUndefined()
    expect(lookup(en, 'inbox.empty.deeper')).toBeUndefined()
  })
})

describe('interpolate', () => {
  it('fills placeholders with strings and numbers', () => {
    expect(interpolate('{who} moved {n} pieces', { who: 'Dana', n: 3 })).toBe('Dana moved 3 pieces')
  })

  it('fills the same placeholder twice', () => {
    expect(interpolate('{key}-1, {key}-2', { key: 'VID' })).toBe('VID-1, VID-2')
  })

  it('leaves a placeholder without a value as written', () => {
    expect(interpolate('# {title}', {})).toBe('# {title}')
    expect(interpolate('{{link}} on its own line')).toBe('{{link}} on its own line')
  })
})

describe('pluralForm', () => {
  const forms = { one: 'one', other: 'other' }

  it('picks the form by the language rules', () => {
    expect(pluralForm(forms, 1, 'en')).toBe('one')
    expect(pluralForm(forms, 2, 'en')).toBe('other')
    expect(pluralForm(forms, 0, 'en')).toBe('other')
    // French says "0 jour", "1,5 jour": zero and fractions below 2 are singular.
    expect(pluralForm(forms, 0, 'fr')).toBe('one')
    expect(pluralForm(forms, 1.5, 'fr')).toBe('one')
  })

  it('uses a written zero form for 0', () => {
    expect(pluralForm({ zero: 'none', one: 'one', other: 'other' }, 0, 'en')).toBe('none')
  })

  it('falls back to other when the language form is not written', () => {
    expect(pluralForm({ other: 'other' }, 1, 'en')).toBe('other')
  })
})

describe('translate', () => {
  it('reads the language first', () => {
    expect(translate(chain, 'inbox.empty')).toBe('Rien ne vous attend')
  })

  it('falls back to English for a key the language does not have', () => {
    expect(translate(chain, 'inbox.hello', { name: 'Dana' })).toBe('Hello Dana')
  })

  it('picks plural forms by count, with the rules of the catalog that has the message', () => {
    expect(translate(chain, 'days', { count: 0 })).toBe('0 jour')
    expect(translate(chain, 'pieces.count', { count: 0 })).toBe('No pieces')
    expect(translate(chain, 'pieces.count', { count: 1 })).toBe('1 piece')
    expect(translate(chain, 'pieces.count', { count: 12 })).toBe('12 pieces')
  })

  it('shows the key itself when no catalog has it', () => {
    expect(translate(chain, 'nowhere.to.be.found')).toBe('nowhere.to.be.found')
  })
})

describe('resolveLanguage', () => {
  const available = ['en', 'fr'] as const

  it('takes the language chosen in Settings', () => {
    expect(resolveLanguage('fr', ['en-US'], available)).toBe('fr')
  })

  it('follows the browser when the choice is auto', () => {
    expect(resolveLanguage('auto', ['fr-CA', 'en'], available)).toBe('fr')
    expect(resolveLanguage('auto', ['de-DE', 'FR'], available)).toBe('fr')
  })

  it('falls back to the first language when nothing matches', () => {
    expect(resolveLanguage('auto', ['de', 'ja'], available)).toBe('en')
    expect(resolveLanguage('xx', [], available)).toBe('en')
  })
})

describe('textDirection', () => {
  it('writes Arabic, Hebrew and Persian right to left', () => {
    expect(textDirection('ar')).toBe('rtl')
    expect(textDirection('he-IL')).toBe('rtl')
    expect(textDirection('fa')).toBe('rtl')
  })

  it('writes the others left to right', () => {
    expect(textDirection('en')).toBe('ltr')
    expect(textDirection('fr-FR')).toBe('ltr')
  })
})

describe('richParts', () => {
  it('splits a message at its tags', () => {
    expect(richParts('Delete <b>{title}</b> and <file>{file}</file>?')).toEqual([
      'Delete ',
      { tag: 'b', parts: ['{title}'] },
      ' and ',
      { tag: 'file', parts: ['{file}'] },
      '?',
    ])
  })

  it('nests tags', () => {
    expect(richParts('<b>very <i>much</i></b>')).toEqual([
      { tag: 'b', parts: ['very ', { tag: 'i', parts: ['much'] }] },
    ])
  })

  it('keeps a tag without its closing tag as text', () => {
    expect(richParts('a <b>b')).toEqual(['a <b>b'])
    expect(richParts('plain')).toEqual(['plain'])
  })
})

describe('templateParams', () => {
  it('reads the values of a filled-in message', () => {
    expect(templateParams('Unknown memory "{name}"', 'Unknown memory "habits"')).toEqual({ name: 'habits' })
    expect(templateParams("Your role ({role}) can't do that here", "Your role (viewer) can't do that here")).toEqual({
      role: 'viewer',
    })
  })

  it('matches a message without placeholders', () => {
    expect(templateParams('Unknown piece', 'Unknown piece')).toEqual({})
  })

  it('needs the same value where a placeholder comes twice', () => {
    expect(templateParams("{p}: that isn't a {p} link", "x: that isn't a x link")).toEqual({ p: 'x' })
    expect(templateParams("{p}: that isn't a {p} link", "x: that isn't a y link")).toBeUndefined()
  })

  it('takes the text around placeholders literally', () => {
    expect(templateParams('Not valid JSON: {detail}', 'Not valid JSON: Unexpected token } (1:2)')).toEqual({
      detail: 'Unexpected token } (1:2)',
    })
    expect(templateParams('Unknown piece', 'Unknown pieces')).toBeUndefined()
    expect(templateParams('a.b', 'axb')).toBeUndefined()
  })
})
