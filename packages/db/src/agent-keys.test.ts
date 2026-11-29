import { describe, expect, it } from 'vitest'

import { AgentKeyStore } from './agent-keys.js'
import { openDatabase } from './database.js'
import { StudioStore } from './studios.js'
import { UserStore } from './users.js'

describe('agent keys', () => {
  it('are shown once, verified by hash, and stop working once revoked', () => {
    const db = openDatabase(':memory:')
    new UserStore(db).create('u1', 'h1', { name: 'Sam', role: 'owner' })
    new StudioStore(db).create('prod', 'Prod', 'u1')
    let t = 1
    const keys = new AgentKeyStore(db, () => t)
    expect(() => keys.create('prod', 'Mac', 'Claude Code', 'u1')).toThrow('handle')
    const { key, token } = keys.create('prod', 'Claude Code · Mac', 'claude-code', 'u1')
    expect(token).toMatch(/^kvr_[\w-]{40,}$/)
    expect(JSON.stringify(db.prepare('SELECT * FROM agent_keys').all())).not.toContain(token)
    t = 5
    expect(keys.verify(token)).toMatchObject({ id: key.id, handle: 'claude-code', lastUsedAt: 5 })
    expect(keys.verify('kvr_nope')).toBeUndefined()
    expect(keys.verify(token.slice(4))).toBeUndefined()
    keys.revoke(key.id)
    expect(keys.verify(token)).toBeUndefined()
    expect(keys.list('prod')).toEqual([])
  })
})
