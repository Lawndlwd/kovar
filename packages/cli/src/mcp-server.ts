import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'

import { needRemote } from './remote.js'
import { remoteStudio } from './studio-client.js'
import { registerAccountTools } from './tools/account.js'
import { registerStudioTools } from './tools/studio.js'

/** kovar's tools for an agent outside it, over stdio: who it is, the studios, memory and jobs when allowed. */
export async function serveMcp(): Promise<void> {
  const server = new McpServer({ name: 'kovar', version: '0.1.0' })
  registerAccountTools(server)
  registerStudioTools(server, () => remoteStudio(needRemote()))
  await server.connect(new StdioServerTransport())
}
