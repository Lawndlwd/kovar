import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { openDatabase } from './database.js'
import { UserStore } from './users.js'

let db: ReturnType<typeof openDatabase>
let store: UserStore

beforeEach(() => {
  db = openDatabase(':memory:')
  store = new UserStore(db)
})

afterEach(() => {
  db.close()
})

describe('UserStore', () => {
  it('creates and retrieves a user', () => {
    const user = store.create('u1', 'handle1', { name: 'Alice', email: 'alice@test.com', role: 'owner' })
    expect(user.id).toBe('u1')
    expect(user.name).toBe('Alice')
    expect(user.role).toBe('owner')

    const found = store.get('u1')
    expect(found?.name).toBe('Alice')
  })

  it('defaults role to member', () => {
    const user = store.create('u1', 'h1', { name: 'Bob' })
    expect(user.role).toBe('member')
  })

  it('finds by handle and email', () => {
    store.create('u1', 'h1', { name: 'Alice', email: 'alice@test.com' })
    expect(store.getByHandle('h1')?.id).toBe('u1')
    expect(store.getByEmail('alice@test.com')?.id).toBe('u1')
  })

  it('lists all users', () => {
    store.create('u1', 'h1', { name: 'A' })
    store.create('u2', 'h2', { name: 'B' })
    expect(store.list()).toHaveLength(2)
  })

  it('updates a user', () => {
    store.create('u1', 'h1', { name: 'A' })
    const updated = store.update('u1', { name: 'B', role: 'admin' })
    expect(updated?.name).toBe('B')
    expect(updated?.role).toBe('admin')
  })

  it('deletes a user', () => {
    store.create('u1', 'h1', { name: 'A' })
    expect(store.delete('u1')).toBe(true)
    expect(store.get('u1')).toBeUndefined()
  })

  it('counts users', () => {
    expect(store.count()).toBe(0)
    store.create('u1', 'h1', { name: 'A' })
    expect(store.count()).toBe(1)
  })
})

describe('credentials', () => {
  it('adds and lists credentials', () => {
    store.create('u1', 'h1', { name: 'A' })
    store.addCredential({ id: 'c1', user_id: 'u1', public_key: 'pk', counter: 0, transports: '[]', name: 'key1' })
    const creds = store.credentials('u1')
    expect(creds).toHaveLength(1)
    expect(creds[0]?.name).toBe('key1')
  })

  it('updates counter on use', () => {
    store.create('u1', 'h1', { name: 'A' })
    store.addCredential({ id: 'c1', user_id: 'u1', public_key: 'pk', counter: 0, transports: '[]', name: 'key1' })
    store.useCredential('c1', 5)
    expect(store.credential('c1')?.counter).toBe(5)
  })

  it('prevents removing last credential', () => {
    store.create('u1', 'h1', { name: 'A' })
    store.addCredential({ id: 'c1', user_id: 'u1', public_key: 'pk', counter: 0, transports: '[]', name: 'key1' })
    expect(store.removeCredential('u1', 'c1')).toBe(false)
  })

  it('removes a credential when more than one exists', () => {
    store.create('u1', 'h1', { name: 'A' })
    store.addCredential({ id: 'c1', user_id: 'u1', public_key: 'pk', counter: 0, transports: '[]', name: 'key1' })
    store.addCredential({ id: 'c2', user_id: 'u1', public_key: 'pk2', counter: 0, transports: '[]', name: 'key2' })
    expect(store.removeCredential('u1', 'c1')).toBe(true)
    expect(store.credentials('u1')).toHaveLength(1)
  })
})

describe('sessions', () => {
  const timing = { idleMs: 3_600_000, maxAgeMs: 86_400_000 }

  it('creates and finds a session', () => {
    store.create('u1', 'h1', { name: 'A' })
    const session = store.createSession('u1', 'hash1', { ip: '127.0.0.1', userAgent: 'test' })
    expect(session.user_id).toBe('u1')

    const found = store.findSessionByHash('hash1', timing)
    expect(found?.id).toBe(session.id)
  })

  it('lists sessions for a user', () => {
    store.create('u1', 'h1', { name: 'A' })
    store.createSession('u1', 'h1', { ip: '127.0.0.1', userAgent: 'test' })
    store.createSession('u1', 'h2', { ip: '127.0.0.1', userAgent: 'test' })
    expect(store.sessions('u1', timing)).toHaveLength(2)
  })

  it('revokes a session', () => {
    store.create('u1', 'h1', { name: 'A' })
    const s = store.createSession('u1', 'hash1', { ip: '127.0.0.1', userAgent: 'test' })
    store.revokeSession(s.id)
    expect(store.findSessionByHash('hash1', timing)).toBeUndefined()
  })

  it('revokes all sessions except one', () => {
    store.create('u1', 'h1', { name: 'A' })
    const s1 = store.createSession('u1', 'h1', { ip: '127.0.0.1', userAgent: 'test' })
    store.createSession('u1', 'h2', { ip: '127.0.0.1', userAgent: 'test' })
    expect(store.revokeSessions('u1', s1.id)).toBe(1)
    expect(store.sessions('u1', timing)).toHaveLength(1)
  })
})

describe('recovery codes', () => {
  it('sets and consumes recovery codes', () => {
    store.create('u1', 'h1', { name: 'A' })
    store.setRecoveryCodes('u1', ['hash1', 'hash2', 'hash3'])
    expect(store.recoveryCodesLeft('u1')).toBe(3)

    expect(store.consumeRecoveryCode('u1', 'hash1')).toBe(true)
    expect(store.recoveryCodesLeft('u1')).toBe(2)

    expect(store.consumeRecoveryCode('u1', 'hash1')).toBe(false)
    expect(store.consumeRecoveryCode('u1', 'wrong')).toBe(false)
  })
})

describe('lastSeen', () => {
  it('is the latest session or passkey use, or null for someone never here', () => {
    let t = 1000
    const timed = new UserStore(db, () => t)
    timed.create('u1', 'h1', { name: 'A' })
    expect(timed.lastSeen('u1')).toBeNull()
    timed.addCredential({ id: 'c1', user_id: 'u1', public_key: 'pk', counter: 0, transports: '[]', name: 'Mac' })
    t = 2000
    timed.useCredential('c1', 1)
    expect(timed.lastSeen('u1')).toBe(2000)
    t = 5000
    timed.createSession('u1', 'h', { ip: '127.0.0.1', userAgent: 'test' })
    expect(timed.lastSeen('u1')).toBe(5000)
  })
})
