import { describe, expect, it } from 'vitest'

import { fileUrl, libraryUrl, sessionUrl, wsUrl } from './urls'

describe('app urls', () => {
  it('builds workspace urls with encoded segments', () => {
    expect(wsUrl('my ws')).toBe('/w/my%20ws')
    expect(wsUrl('w', 'jobs')).toBe('/w/w/jobs')
    expect(fileUrl('w', 'a b/c.md')).toBe('/w/w/files/a%20b/c.md')
    expect(libraryUrl('w')).toBe('/w/w/opencode')
    expect(libraryUrl('w', 'skills/x/SKILL.md')).toBe('/w/w/opencode/skills/x/SKILL.md')
    expect(sessionUrl('w', 'ses 1')).toBe('/w/w/chat?session=ses%201')
  })
})
