import { describe, expect, it } from 'vitest'

import { openDatabase } from './database.js'
import { InviteStore } from './invites.js'

const input = {
  email: 'dogu@example.com',
  name: 'Dogu',
  note: null,
  role: 'member' as const,
  workspace: 'Production',
  studioRole: 'producer' as const,
}

describe('invites', () => {
  it('keep their code hashed, work once, and stop at their expiry', () => {
    const db = openDatabase(':memory:')
    let t = 1000
    const invites = new InviteStore(db, () => t)
    const inv = invites.create('ABCD-EFGH', input, 'owner', 5000)
    expect(JSON.stringify(db.prepare('SELECT * FROM invites').all())).not.toContain('ABCD-EFGH')
    expect(invites.byCode('ABCD-EFGH')).toMatchObject({ id: inv.id, email: 'dogu@example.com', studioRole: 'producer' })
    expect(invites.list()).toHaveLength(1)
    t = 5000
    expect(invites.byCode('ABCD-EFGH')).toBeUndefined()
    expect(invites.list()).toEqual([])
    t = 1000
    expect(invites.consume('ABCD-EFGH')?.id).toBe(inv.id)
    expect(invites.consume('ABCD-EFGH')).toBeUndefined()
  })

  it('get a new code when sent again: the old link stops working', () => {
    const db = openDatabase(':memory:')
    const invites = new InviteStore(db, () => 1000)
    const inv = invites.create('OLD1-CODE', input, 'owner', 9000)
    invites.renew(inv.id, 'NEW1-CODE', 20_000)
    expect(invites.byCode('OLD1-CODE')).toBeUndefined()
    expect(invites.byCode('NEW1-CODE')?.expiresAt).toBe(20_000)
  })
})
