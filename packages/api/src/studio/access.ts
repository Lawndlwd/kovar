import type { AgentAccess, Role, StudioMember, StudioRole } from '@kovar/db'

/** What someone does in a studio; each role allows a fixed set (Settings › Roles shows the same matrix). */
export type StudioAction = 'read' | 'comment' | 'review' | 'make' | 'post' | 'numbers' | 'configure' | 'members'

/**
 * A member's role, or `agent`: an AI or Claude Code working with a key, or `reader`: an agent its
 * member signed in to read only.
 */
export type AccessRole = StudioRole | 'agent' | 'reader'

const ALLOWED: Record<AccessRole, readonly StudioAction[]> = {
  owner: ['read', 'comment', 'review', 'make', 'post', 'numbers', 'configure', 'members'],
  producer: ['read', 'comment', 'review', 'make', 'post', 'numbers', 'configure'],
  reviewer: ['read', 'comment', 'review'],
  viewer: ['read', 'comment'],
  // Agents write and read numbers; approving, posting and settings stay with people.
  agent: ['read', 'comment', 'make', 'numbers'],
  reader: ['read'],
}

export const can = (role: AccessRole, action: StudioAction) => ALLOWED[role].includes(action)

/**
 * Someone's role in a studio: kovar's owners and admins own every studio; anyone else needs to be
 * a member. Undefined: no access at all.
 */
export function studioRole(globalRole: Role, member: StudioMember | undefined): StudioRole | undefined {
  if (globalRole === 'owner' || globalRole === 'admin') return 'owner'
  return member?.role
}

/** Whether a member limited to some channels sees a piece of `channelId` (pieces without a channel: everyone). */
export const seesChannel = (channels: string[], channelId: string | null) =>
  channels.length === 0 || channelId === null || channels.includes(channelId)

/**
 * The role an agent signed in by a member works with: what the member chose when approving it, and
 * never more than the member's own role. `agent` for a reviewer or viewer leaves what both allow
 * (reading and commenting: a viewer).
 */
export function connectionRole(memberRole: StudioRole, access: AgentAccess): AccessRole {
  switch (access) {
    case 'member':
      return memberRole
    case 'read':
      return 'reader'
    case 'agent':
      return can(memberRole, 'make') ? 'agent' : 'viewer'
  }
}
