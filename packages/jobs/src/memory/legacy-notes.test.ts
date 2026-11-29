import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { globalMemoryDir, peopleNotesDir, peoplePath } from '../helpers/paths.js'
import { importPeopleNotes } from './legacy-notes.js'
import { listMemories } from './store.js'

describe('importPeopleNotes', () => {
  it('turns old person notes into memories once, pinning the ones about the user and the AI', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'notes-'))
    await mkdir(peopleNotesDir(root), { recursive: true })
    await writeFile(peoplePath(root), JSON.stringify([{ id: 'sofia', name: 'Sofia' }]))
    await writeFile(path.join(peopleNotesDir(root), 'me.md'), 'Writes in French. Short answers.\n')
    await writeFile(path.join(peopleNotesDir(root), 'sofia.md'), 'Edits the Arabic channel.\n')
    await writeFile(path.join(peopleNotesDir(root), 'empty.md'), '  \n')

    expect(await importPeopleNotes(root)).toEqual(['About the user', 'About Sofia'])
    expect(await importPeopleNotes(root)).toEqual([])
    const memories = await listMemories(globalMemoryDir(root), 'global')
    expect(memories.map((m) => [m.title, m.pinned, m.body.trim()])).toEqual(
      expect.arrayContaining([
        ['About the user', true, 'Writes in French. Short answers.'],
        ['About Sofia', false, 'Edits the Arabic channel.'],
      ]),
    )
  })

  it('does nothing without old notes', async () => {
    expect(await importPeopleNotes(await mkdtemp(path.join(tmpdir(), 'notes-')))).toEqual([])
  })
})
