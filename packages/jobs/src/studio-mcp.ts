#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'

import { registerStudioTools } from './mcp/tools/studio.js'

// The studio tools alone, for agents outside kovar (Claude Code on a Mac): run with KOVAR_URL and
// KOVAR_AGENT_KEY (a key from Studio settings › Agents). See packages/jobs/src/studio/client.ts.
const server = new McpServer({ name: 'kovar-studio', version: '0.1.0' })
registerStudioTools(server)
await server.connect(new StdioServerTransport())
