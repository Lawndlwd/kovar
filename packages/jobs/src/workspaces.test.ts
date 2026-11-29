import { mkdir, mkdtemp, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { isValidWorkspaceName, listWorkspaces } from './workspaces.js'

describe('isValidWorkspaceName', () => {
  it('accepts plain folder names', () => {
    expect(isValidWorkspaceName('personal')).toBe(true)
  })

  it('rejects traversal and hidden names', () => {
    expect(isValidWorkspaceName('..')).toBe(false)
    expect(isValidWorkspaceName('a/../b')).toBe(false)
    expect(isValidWorkspaceName('.hidden')).toBe(false)
  })
})

describe('listWorkspaces', () => {
  it('lists folders and links to folders elsewhere, not files, broken links or hidden ones', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'kovar-ws-'))
    const elsewhere = await mkdtemp(path.join(tmpdir(), 'kovar-studio-'))
    await mkdir(path.join(root, 'notes'))
    await mkdir(path.join(root, '.cache'))
    await writeFile(path.join(root, 'readme.txt'), 'x')
    await symlink(elsewhere, path.join(root, 'studio'))
    await symlink(path.join(root, 'nope'), path.join(root, 'broken'))
    expect((await listWorkspaces(root)).map((w) => w.name)).toEqual(['notes', 'studio'])
  })
})
