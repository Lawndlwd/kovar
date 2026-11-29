import type { Role, StudioMember, StudioRole } from '@kovar/db'

/** What someone does in a studio; each role allows a fixed set (Settings › Roles shows the same matrix). */
export type StudioAction = 'read' | 'comment' | 'review' | 'make' | 'post' | 'numbers' | 'configure' | 'members'

/** A member's role, or `agent`: an AI or Claude Code working with a key. */
export type AccessRole = StudioRole | 'agent'

const ALLOWED: Record<AccessRole, readonly StudioAction[]> = {
  owner: ['read', 'comment', 'review', 'make', 'post', 'numbers', 'configure', 'members'],
  producer: ['read', 'comment', 'review', 'make', 'post', 'numbers', 'configure'],
  reviewer: ['read', 'comment', 'review'],
  viewer: ['read', 'comment'],
  // Agents write and read numbers; approving, posting and settings stay with people.
  agent: ['read', 'comment', 'make', 'numbers'],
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
