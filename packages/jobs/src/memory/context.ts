import { globalMemoryDir, workspaceMemoryDir } from '../helpers/paths.js'
import { workspacesRoot } from '../workspaces.js'
import { listMemories } from './store.js'

export type MemoryContext = {
  root?: string
  /** The current workspace's folder, when the chat runs in one. */
  wsPath?: string
}

/** Everything the AI may remember in this context: the global and workspace memories. */
export async function collectMemory(ctx: MemoryContext) {
  const root = ctx.root ?? workspacesRoot()
  const [global, local] = await Promise.all([
    listMemories(globalMemoryDir(root), 'global'),
    ctx.wsPath ? listMemories(workspaceMemoryDir(ctx.wsPath), 'workspace') : Promise.resolve([]),
  ])
  return { root, memories: [...local, ...global] }
}
