import path from 'node:path'

import { workspacesRoot } from '../workspaces.js'

// kovar's own data lives in hidden `.kovar` folders: global ones under the workspaces root, per-workspace
// ones inside the workspace.

const kovarDir = (dir: string) => path.join(dir, '.kovar')

export const peoplePath = (root = workspacesRoot()) => path.join(kovarDir(root), 'people.json')
export const peopleNotesDir = (root = workspacesRoot()) => path.join(kovarDir(root), 'people')
export const globalMemoryDir = (root = workspacesRoot()) => path.join(kovarDir(root), 'memory')
export const workspaceMemoryDir = (wsPath: string) => path.join(kovarDir(wsPath), 'memory')
