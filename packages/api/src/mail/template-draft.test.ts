import { describe, expect, it } from 'vitest'

import { draftPrompt, parseDraft } from './template-draft.js'

describe('drafting an email template with the AI', () => {
  it('asks for JSON in the asker’s language, with the placeholders a contact email fills in', () => {
    const p = draftPrompt('remind a guest about filming', { language: 'French' })
    expect(p).toContain('remind a guest about filming')
    expect(p).toContain('Write it in French')
    expect(p).toContain('{{first_name}}')
    expect(draftPrompt('x', { current: { subject: 'Old', body: 'Old body' } })).toContain('Improve this draft')
  })

  it('reads the draft even with words or a code fence around it', () => {
    expect(parseDraft('Sure!\n```json\n{"subject": "Hi", "body": "Hello {{name}}"}\n```')).toEqual({
      subject: 'Hi',
      body: 'Hello {{name}}',
    })
    expect(() => parseDraft('no json here')).toThrow('did not answer with a draft')
    expect(() => parseDraft('{"subject": ""}')).toThrow('did not answer with a draft')
  })
})
