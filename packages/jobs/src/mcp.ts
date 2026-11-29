#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'

import { registerJobTools } from './mcp/tools/jobs.js'
import { registerStudioTools } from './mcp/tools/studio.js'
import { registerTeamTools } from './mcp/tools/team.js'

const server = new McpServer({ name: 'kovar-jobs', version: '0.1.0' })

registerJobTools(server)
registerTeamTools(server)
registerStudioTools(server)

await server.connect(new StdioServerTransport())
