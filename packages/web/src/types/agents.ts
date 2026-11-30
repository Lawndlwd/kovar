// Agents a member signs in (`kovar login`), as the API returns them (/kovar/api/agent, and a
// studio's /connections). Built on @kovar/db's types, type-only.

import type {
  AgentAccess,
  AgentActivity as DbAgentActivity,
  AgentConnection as DbAgentConnection,
  DeviceRequest,
  StudioRole,
} from '@kovar/db'

import type { AccessRole } from './studio'

export type { AgentAccess }

/** A write an agent made, for the audit. */
export type AgentActivity = DbAgentActivity

/** One of your agents (Settings › Security), with what it did lately. */
export type AgentConnection = DbAgentConnection & { studioName: string | null; activity: AgentActivity[] }

/** An agent reaching a studio (Studio settings › Agents): who it acts as, its role there. */
export type StudioConnection = DbAgentConnection & {
  member: { id: string; name: string }
  role: AccessRole
  activity: AgentActivity[]
}

/** A sign-in waiting for your approval (/connect). */
export type AgentRequest = DeviceRequest & {
  /** Whether it came from the address you are on (else, maybe someone else's). */
  sameAddress: boolean
  /** Where you may let it work, with your role in each. */
  studios: Array<{ id: string; name: string; role: StudioRole }>
  /** Whether you may give it the AI's memory and jobs. */
  ai: boolean
}

/** What you allow when approving. */
export type AgentGrant = {
  name: string
  studioId: string | null
  access: AgentAccess
  ai: boolean
  days: 1 | 7 | 30 | 90
}
