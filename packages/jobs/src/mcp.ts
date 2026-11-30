#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { registerStudioTools } from 'kovar-cli'

import { registerJobTools } from './mcp/tools/jobs.js'
import { registerTeamTools } from './mcp/tools/team.js'
import { studioTransport } from './studio/transport.js'

const server = new McpServer({ name: 'kovar-jobs', version: '0.1.0' })

registerJobTools(server)
registerTeamTools(server)
registerStudioTools(server, studioTransport)

await server.connect(new StdioServerTransport())
