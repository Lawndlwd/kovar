import type { FormField } from '@opencode/client'
import { describe, expect, it } from 'vitest'

import { fieldShown, formAnswer, formDefaults, missingRequired } from './chatForm'

const fields: FormField[] = [
  { key: 'name', type: 'string', required: true },
  { key: 'tone', type: 'string', options: [{ value: 'calm', label: 'Calm' }], default: 'calm' },
  { key: 'notify', type: 'boolean' },
  { key: 'channel', type: 'string', required: true, when: [{ key: 'notify', op: 'eq', value: true }] },
  { key: 'tags', type: 'multiselect', options: [{ value: 'a', label: 'A' }] },
  { key: 'count', type: 'integer', default: 'Infinity' },
  { key: 'docs', type: 'external', url: 'https://example.com' },
]

describe('chat forms', () => {
  it('start from each default, empty otherwise', () => {
    expect(formDefaults(fields)).toEqual({ name: '', tone: 'calm', notify: false, channel: '', tags: [] })
  })

  it('show a field only when its rules hold', () => {
    const channel = fields[3]
    expect(channel && fieldShown(channel, { notify: false })).toBe(false)
    expect(channel && fieldShown(channel, { notify: true })).toBe(true)
  })

  it('name the required fields still empty, shown ones only', () => {
    expect(missingRequired(fields, formDefaults(fields))).toEqual(['name'])
    expect(missingRequired(fields, { ...formDefaults(fields), name: 'x', notify: true })).toEqual(['channel'])
  })

  it('answer with the shown fields', () => {
    expect(formAnswer(fields, { ...formDefaults(fields), name: 'x' })).toEqual({
      name: 'x',
      tone: 'calm',
      notify: false,
      tags: [],
    })
  })
})
