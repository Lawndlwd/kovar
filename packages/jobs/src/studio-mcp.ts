#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { registerStudioTools } from 'kovar-cli'

import { studioTransport } from './studio/transport.js'

// The studio tools alone, for agents outside kovar with a studio key: run with KOVAR_URL and
// KOVAR_AGENT_KEY (a key from Studio settings › Agents). Kept for existing setups; `npx kovar-cli
// mcp` (packages/cli) serves the same tools after `kovar login`.
const server = new McpServer({ name: 'kovar-studio', version: '0.1.0' })
registerStudioTools(server, studioTransport)
await server.connect(new StdioServerTransport())
