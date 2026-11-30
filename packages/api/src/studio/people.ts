import type { DatabaseSync } from 'node:sqlite'

import { AgentKeyStore, StudioStore, UserStore } from '@kovar/db'

import { AI_HANDLE, memberHandles } from './mentions.js'

/**
 * Who works in a studio: its members (and kovar's owners and admins, who own every studio) with
 * their names and mention handles, and the studio's agents (each mentioned by its own handle).
 */
export function studioPeople(db: DatabaseSync) {
  const studios = new StudioStore(db)
  const users = new UserStore(db)
  const agentKeys = new AgentKeyStore(db)
  return (studioId: string) => {
    const agents = [
      ...new Map(agentKeys.list(studioId).map((k) => [k.handle, { handle: k.handle, name: k.name }])).values(),
    ]
    const all = users.list()
    const members = studios.members(studioId).flatMap((m) => {
      const u = all.find((x) => x.id === m.userId)
      return u ? [{ userId: u.id, name: u.name, role: m.role, channels: m.channels }] : []
    })
    const owners = all
      .filter((u) => (u.role === 'owner' || u.role === 'admin') && !members.some((m) => m.userId === u.id))
      .map((u) => ({ userId: u.id, name: u.name, role: 'owner' as const, channels: [] }))
    const everyone = [...members, ...owners]
    const handles = memberHandles(everyone, [AI_HANDLE, ...agents.map((a) => a.handle)])
    const handleOf = new Map([...handles].map(([handle, userId]) => [userId, handle]))
    const list = everyone.map((m) => Object.assign(m, { handle: handleOf.get(m.userId) ?? '' }))
    return { list, handles, agents }
  }
}
