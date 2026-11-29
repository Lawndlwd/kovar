import { notFound, resolveWorkspace, type Workspace } from '@kovar/jobs'
import type { Request } from 'express'

/**
 * The request's workspace. An unknown one is a plain 404: the underlying error lists every
 * workspace and the root path, which is for the AI and the logs, not for a browser.
 */
export async function wsOf(req: Request): Promise<Workspace> {
  const name = (req.params as { ws?: string }).ws ?? ''
  try {
    return await resolveWorkspace(name, req.app.get('workspacesRoot'))
  } catch {
    throw notFound(`Unknown workspace "${name}"`)
  }
}
