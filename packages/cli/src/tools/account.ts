import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'

import { needRemote, remoteCall } from '../remote.js'
import { studioName } from '../studio-client.js'
import { workspaceArg } from './args.js'
import { safe } from './format.js'

// For an agent signed in with `kovar login`: who it is and where it may work, and, when its member
// gave it them, the AI's memory and jobs. kovar checks every call against what the member granted.

const wsPath = (workspace: string) => `/ws/${encodeURIComponent(studioName(workspace))}`

export function registerAccountTools(server: McpServer): void {
  server.registerTool(
    'kovar_whoami',
    {
      description:
        'Who you are in kovar: the member you act as, the studios you may work in with your role in each (agent: read, write pages, comment, move pieces up to a review; reader: read only), when your sign-in ends, and whether you have the AI memory and jobs. Read it first.',
    },
    safe(async () => remoteCall(needRemote(), 'GET', '/agent/me')),
  )

  server.registerTool(
    'kovar_memory',
    {
      description:
        "kovar's AI memory: rules, preferences, habits and facts kept for everyone (no workspace) or one studio. Only if kovar_whoami says you have the AI.",
      inputSchema: { workspace: workspaceArg.optional() },
    },
    safe(async ({ workspace }) =>
      remoteCall(needRemote(), 'GET', workspace ? `${wsPath(workspace)}/memory` : '/memory'),
    ),
  )

  server.registerTool(
    'kovar_remember',
    {
      description:
        "Keep something in kovar's AI memory, for everyone (no workspace) or one studio. Only what someone asked you to remember, or a lasting fact; never secrets.",
      inputSchema: {
        workspace: workspaceArg.optional(),
        title: z.string().describe('Short, e.g. "Captions are in French".'),
        body: z.string().describe('Markdown.'),
        type: z.enum(['rule', 'preference', 'habit', 'fact']).optional(),
      },
    },
    safe(async ({ workspace, title, body, type }) =>
      remoteCall(needRemote(), 'POST', workspace ? `${wsPath(workspace)}/memory` : '/memory', {
        title,
        body,
        ...(type ? { type } : {}),
      }),
    ),
  )

  server.registerTool(
    'kovar_jobs',
    {
      description:
        "A studio's scheduled AI jobs, with their next runs and last result. Only if kovar_whoami says you have the AI.",
      inputSchema: { workspace: workspaceArg },
    },
    safe(async ({ workspace }) => remoteCall(needRemote(), 'GET', `${wsPath(workspace)}/jobs`)),
  )
}
