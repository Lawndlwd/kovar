import { describe, expect, it } from 'vitest'

import { ChatSessionStore } from './chat-sessions.js'
import { openDatabase } from './database.js'

describe('chat sessions', () => {
  it("are each person's own, per workspace, newest first", () => {
    let t = 0
    const store = new ChatSessionStore(openDatabase(':memory:'), () => ++t)
    store.claim('s1', 'ana', 'Production')
    store.claim('s2', 'ben', 'Production')
    store.claim('s3', 'ana', 'Production')
    store.claim('s4', 'ana', 'Other')
    expect(store.listFor('ana', 'Production')).toEqual(['s3', 's1'])
    expect(store.listFor('ben', 'Production')).toEqual(['s2'])
    expect(store.ownerOf('s2')).toBe('ben')
    expect(store.ownerOf('job-run')).toBeUndefined()
  })

  it('keep the first owner, and forget a session that is gone', () => {
    const store = new ChatSessionStore(openDatabase(':memory:'))
    store.claim('s1', 'ana', 'P')
    store.claim('s1', 'ben', 'P')
    expect(store.ownerOf('s1')).toBe('ana')
    store.forget('s1')
    expect(store.ownerOf('s1')).toBeUndefined()
  })
})
