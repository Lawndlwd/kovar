import type { StudioRole } from './studio'

export type User = {
  id: string
  name: string
  email: string | null
  avatar: string | null
  role: 'owner' | 'admin' | 'member' | 'viewer'
  createdAt: number
}

export type AuthStatus = {
  authenticated: boolean
  /** No passkey registered yet: the sign-in page asks for the setup code instead. */
  setupRequired: boolean
  user?: Pick<User, 'id' | 'name' | 'email' | 'avatar' | 'role'>
  recoveryCodesLeft?: number
}

export type Passkey = {
  id: string
  name: string
  createdAt: number
  lastUsedAt: number | null
}

/** A signed-in browser. */
export type AuthSession = {
  id: string
  createdAt: number
  lastSeenAt: number
  ip: string
  userAgent: string
  current: boolean
}

/** A new invite: their kovar role and, for a member, the studio (workspace) they join and their role there. */
export type InviteInput = {
  role: 'admin' | 'member'
  workspace?: string
  studioRole?: StudioRole
  /** Limits them to these studio channels; empty or left out: every channel. */
  channels?: string[]
  /** With an address it's emailed (Settings › Mail). */
  email?: string
  name?: string
  note?: string
}
