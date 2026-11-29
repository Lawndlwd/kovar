import { describe, expect, it } from 'vitest'

import { parseContacts } from './contactsImport'

describe('pasted contacts', () => {
  it('read a spreadsheet with a header row, in any column order', () => {
    expect(
      parseContacts('Name,Email,Company,Tags\n"Lee, Sam",sam@example.com,Acme,guest|sponsor\nNo address,,,\n'),
    ).toEqual([{ name: 'Lee, Sam', email: 'sam@example.com', company: 'Acme', tags: ['guest', 'sponsor'] }])
  })

  it('read one person per line, with or without a name', () => {
    expect(parseContacts('Sam Lee <sam@example.com>\nana@example.com\nBo, bo@example.com\njust words')).toEqual([
      { email: 'sam@example.com', name: 'Sam Lee' },
      { email: 'ana@example.com' },
      { email: 'bo@example.com', name: 'Bo' },
    ])
  })
})
