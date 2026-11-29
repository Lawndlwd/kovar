import { describe, expect, it } from 'vitest'

import { inviteRole, inviteSees, inviteTitle } from './invite'

describe('inviteRole', () => {
  it('says what a studio role does', () =>
    expect(inviteRole({ role: 'member', studioRole: 'reviewer' })).toBe('Reviewer: you approve or send back'))
  it('says what a kovar role does without a studio', () =>
    expect(inviteRole({ role: 'admin', studioRole: null })).toBe('Admin: you run kovar and every studio'))
})

describe('inviteTitle', () => {
  it('names the studio, else the organization', () => {
    expect(inviteTitle({ studio: 'Production', org: 'Navber' })).toBe('Join Production')
    expect(inviteTitle({ studio: null, org: 'Navber' })).toBe('Join Navber')
    expect(inviteTitle(undefined)).toBe('Join the team')
  })
})

describe('inviteSees', () => {
  it('names the channels, or says every channel', () => {
    expect(inviteSees(['Arabic'])).toBe('The Arabic channel only')
    expect(inviteSees(['English', 'Arabic', 'French'])).toBe('The English, Arabic and French channels only')
    expect(inviteSees([])).toBe('Every channel, until an owner limits it')
  })
})
