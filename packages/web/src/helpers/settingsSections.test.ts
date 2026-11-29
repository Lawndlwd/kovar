import { describe, expect, it } from 'vitest'

import { landingSection, sectionFrom, settingsMenu } from './settingsSections'

const flat = (m: ReturnType<typeof settingsMenu>) => m.flatMap((g) => g.sections)

describe('settings sections', () => {
  it('show everyone their own settings and the team', () => {
    const member = settingsMenu({ configureStudio: false, owner: false, ai: true })
    expect(member.map((g) => g.group)).toEqual(['you', 'team'])
    expect(flat(member)).toEqual(['general', 'security', 'people'])
  })

  it("show who runs the studio its settings, and the owner the server's", () => {
    const owner = settingsMenu({ configureStudio: true, owner: true, ai: true })
    expect(owner.map((g) => g.group)).toEqual(['you', 'studio', 'team', 'server'])
    expect(flat(owner)).toContain('pipeline')
    expect(flat(owner)).toContain('mail')
    expect(flat(settingsMenu({ configureStudio: true, owner: true, ai: false }))).not.toContain('ai')
  })

  it('open on the studio for those who run it, else on their own', () => {
    expect(landingSection({ configureStudio: true, owner: false, ai: false })).toBe('studio')
    expect(landingSection({ configureStudio: false, owner: true, ai: false })).toBe('general')
  })

  it('read old addresses as their new sections', () => {
    expect(sectionFrom('members')).toBe('people')
    expect(sectionFrom('roles')).toBe('people')
    expect(sectionFrom('team')).toBe('people')
    expect(sectionFrom('connections')).toBe('agents')
    expect(sectionFrom('channels')).toBe('channels')
    expect(sectionFrom('nope')).toBeUndefined()
    expect(sectionFrom(undefined)).toBeUndefined()
  })
})
