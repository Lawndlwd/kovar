import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { openDatabase, PieceStore, StudioStore, UserStore } from '@kovar/db'
import { beforeEach, describe, expect, it } from 'vitest'

import { studioTools } from './studio-tools.js'

let db: ReturnType<typeof openDatabase>
let where: { workspace: string; dir: string; root: string }

beforeEach(async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'voice-'))
  where = { workspace: 'prod', dir: path.join(root, 'prod'), root }
  db = openDatabase(':memory:')
  const users = new UserStore(db)
  users.create('sam', 'sam', { name: 'Sam', role: 'owner' })
  users.create('rita', 'rita', { name: 'Rita', role: 'member' })
  const studios = new StudioStore(db)
  studios.create('prod', 'Production', 'sam')
  const series = studios.addSeries('prod', { key: 'BIX', name: 'BIX' })
  new PieceStore(db).create('prod', { seriesId: series.id, title: 'Free Hermès faces' }, 'sam')
})

const run = async (who: 'sam' | 'rita', name: string, args: object = {}, opened: string[] = []) => {
  const caller =
    who === 'sam'
      ? { id: 'sam', name: 'Sam', role: 'owner' as const }
      : { id: 'rita', name: 'Rita', role: 'member' as const }
  const tool = studioTools(db, caller, where, (p) => opened.push(p)).find((t) => t.name === name)
  return tool?.execute(args, { signal: new AbortController().signal })
}

describe('the studio tools', () => {
  it('give the overview and find pieces by key or words', async () => {
    expect(await run('sam', 'studio_overview')).toMatch(/Studio "Production". Stages: Idea: 1/)
    expect(await run('sam', 'find_pieces', { query: 'hermès' })).toMatch(/BIX-1 "Free Hermès faces" · Idea/)
    expect(await run('sam', 'read_piece', { piece: 'BIX-1' })).toMatch(/^BIX-1 "Free Hermès faces", stage Idea/)
  })

  it("someone who isn't a member reads nothing", async () => {
    await expect(run('rita', 'studio_overview')).rejects.toThrow(/aren't a member/)
  })

  it('opens pages by name and a piece by its key', async () => {
    const opened: string[] = []
    await run('sam', 'open_page', { page: 'inbox' }, opened)
    await run('sam', 'open_page', { page: 'piece', piece: 'bix-1' }, opened)
    expect(opened[0]).toBe('studio/inbox')
    expect(opened[1]).toMatch(/^studio\/pieces\/.+/)
    await expect(run('sam', 'open_page', { page: 'piece' })).rejects.toThrow(/Which piece/)
  })

  it('saves a memory and reads it back', async () => {
    expect(await run('sam', 'memory_save', { title: 'Hooks rule', body: 'Numbers first', scope: 'workspace' })).toBe(
      'Saved "Hooks rule".',
    )
    expect(await run('sam', 'memory_read', { title: 'Hooks rule' })).toMatch(/Numbers first/)
  })
})
