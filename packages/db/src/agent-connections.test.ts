import { describe, expect, it } from 'vitest'

import { AgentConnectionStore, normalizeUserCode } from './agent-connections.js'
import { openDatabase } from './database.js'
import { StudioStore } from './studios.js'
import { UserStore } from './users.js'

const DAY = 86_400_000

const setup = () => {
  const db = openDatabase(':memory:')
  new UserStore(db).create('u1', 'h1', { name: 'Sam', role: 'member' })
  new StudioStore(db).create('prod', 'Prod', 'u1')
  const clock = { t: 1_000_000 }
  const store = new AgentConnectionStore(db, () => clock.t)
  return { db, clock, store }
}

const grant = {
  userId: 'u1',
  name: 'Claude Code · Mac',
  studioId: 'prod',
  access: 'agent' as const,
  ai: false,
  days: 30,
}

describe('normalizeUserCode', () => {
  it('reads a code however it was typed, and refuses what cannot be one', () => {
    expect(normalizeUserCode('bcdf ghjk')).toBe('BCDF-GHJK')
    expect(normalizeUserCode('BCDF-GHJK')).toBe('BCDF-GHJK')
    expect(normalizeUserCode('BCDF-GHJ')).toBeUndefined()
    expect(normalizeUserCode('ABCD-EFGH')).toBeUndefined()
  })
})

describe('agent connections', () => {
  it('signs an agent in once its member approves the code, handing the token over once', () => {
    const { db, clock, store } = setup()
    const { deviceCode, userCode } = store.startDevice('Claude Code', '127.0.0.1')
    expect(userCode).toMatch(/^[A-Z]{4}-[A-Z]{4}$/)
    expect(store.poll(deviceCode)).toEqual({ state: 'pending' })
    clock.t += 1000
    expect(store.poll(deviceCode)).toEqual({ state: 'slow_down' })
    expect(store.device(userCode.toLowerCase())).toMatchObject({ client: 'Claude Code', ip: '127.0.0.1' })

    const made = store.approve(userCode, grant)
    expect(made).toMatchObject({ userId: 'u1', studioId: 'prod', access: 'agent', expiresAt: clock.t + 30 * DAY })
    expect(store.device(userCode)).toBeUndefined()
    // Approved but not collected yet: not listed, no token works.
    expect(store.live()).toEqual([])

    clock.t += 5000
    const out = store.poll(deviceCode)
    if (out.state !== 'approved') throw new Error(`expected approved, got ${out.state}`)
    expect(out.token).toMatch(/^kva_/)
    expect(JSON.stringify(db.prepare('SELECT * FROM agent_connections').all())).not.toContain(out.token)
    expect(store.poll(deviceCode)).toEqual({ state: 'expired' })
    expect(store.verify(out.token)).toMatchObject({ id: made.id, lastUsedAt: clock.t })
    expect(store.forUser('u1').map((c) => c.id)).toEqual([made.id])
  })

  it('tells the agent when its member says no', () => {
    const { store } = setup()
    const { deviceCode, userCode } = store.startDevice('Codex', '10.0.0.1')
    expect(store.deny(userCode)).toBe(true)
    expect(store.poll(deviceCode)).toEqual({ state: 'denied' })
    expect(() => store.approve(userCode, grant)).toThrow('expired')
  })

  it('lets a code lapse after ten minutes', () => {
    const { clock, store } = setup()
    const { deviceCode, userCode } = store.startDevice('Codex', '10.0.0.1')
    clock.t += 10 * 60_000
    expect(store.device(userCode)).toBeUndefined()
    expect(store.poll(deviceCode)).toEqual({ state: 'expired' })
    expect(store.poll('kva_not-a-device-code')).toEqual({ state: 'expired' })
  })

  it('stops a token when it is revoked or expires', () => {
    const { clock, store } = setup()
    const sign = () => {
      const d = store.startDevice('Claude Code', '127.0.0.1')
      store.approve(d.userCode, { ...grant, days: 1 })
      clock.t += 5000
      const out = store.poll(d.deviceCode)
      if (out.state !== 'approved') throw new Error('not approved')
      return out
    }
    const a = sign()
    expect(store.revoke(a.connection.id, 'u1')).toBe(true)
    expect(store.verify(a.token)).toBeUndefined()
    expect(store.revoke(a.connection.id, 'u1')).toBe(false)

    const b = sign()
    clock.t += DAY
    expect(store.verify(b.token)).toBeUndefined()
    expect(store.live()).toEqual([])
  })

  it('refuses a grant without a name or with too long a life', () => {
    const { store } = setup()
    const { userCode } = store.startDevice('x', 'ip')
    expect(() => store.approve(userCode, { ...grant, name: ' ' })).toThrow('name')
    expect(() => store.approve(userCode, { ...grant, days: 400 })).toThrow('days')
  })

  it('keeps what each connection wrote, newest first, per connection and per studio', () => {
    const { clock, store } = setup()
    const d = store.startDevice('Claude Code', '127.0.0.1')
    const c = store.approve(d.userCode, grant)
    store.record(c.id, 'prod', 'POST', '/kovar/api/ws/prod/studio/pieces', 201)
    clock.t += 1
    store.record(c.id, null, 'POST', '/kovar/api/agent/logout', 204)
    expect(store.activity(c.id).map((a) => a.path)).toEqual([
      '/kovar/api/agent/logout',
      '/kovar/api/ws/prod/studio/pieces',
    ])
    expect(store.studioActivity('prod')).toMatchObject([{ method: 'POST', status: 201 }])
  })
})
