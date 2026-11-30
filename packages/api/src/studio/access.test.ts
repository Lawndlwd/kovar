import { describe, expect, it } from 'vitest'

import { can, connectionRole } from './access.js'

describe('connectionRole', () => {
  it('gives a signed-in agent what its member chose, never more than the member may', () => {
    expect(connectionRole('producer', 'member')).toBe('producer')
    expect(connectionRole('owner', 'agent')).toBe('agent')
    expect(connectionRole('producer', 'agent')).toBe('agent')
    // A reviewer's agent can't make what its reviewer can't: it reads and comments.
    expect(connectionRole('reviewer', 'agent')).toBe('viewer')
    expect(connectionRole('viewer', 'agent')).toBe('viewer')
    expect(connectionRole('owner', 'read')).toBe('reader')
  })

  it('lets a read-only agent read and nothing else', () => {
    expect(can('reader', 'read')).toBe(true)
    expect(can('reader', 'comment')).toBe(false)
    expect(can('reader', 'make')).toBe(false)
  })

  it('never lets an agent approve, post or change settings', () => {
    for (const action of ['review', 'post', 'configure', 'members'] as const)
      expect(can(connectionRole('owner', 'agent'), action)).toBe(false)
  })
})
