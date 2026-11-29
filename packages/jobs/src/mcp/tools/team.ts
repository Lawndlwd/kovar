import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'

import { internalCall } from '../../connections/index.js'
import { safe } from '../format.js'

// Read-only on purpose: who is in the team is decided by people in Settings, never by the AI.

export function registerTeamTools(server: McpServer): void {
  server.registerTool(
    'list_users',
    { description: 'List the team: every user who can sign in (id, name, role).' },
    safe(async () => internalCall('GET', '/users')),
  )
}
