import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

import { statusOf } from '../errors.js'
import { parseJson } from '../helpers/json.js'
import { globalMemoryDir, peopleNotesDir, peoplePath } from '../helpers/paths.js'
import { createMemory } from './store.js'

// kovar used to keep a note per person (<root>/.kovar/people/<id>.md: @me the user, @ai how the AI
// should work, then teammates). People are gone; what those notes said lives on as memories. The
// note files are left where they are.

const titleOf = (id: string, name: string) =>
  id === 'me' ? 'About the user' : id === 'ai' ? 'How the user wants you to work' : `About ${name}`

/** People's names from the old people.json, when it is there. */
async function names(root: string): Promise<Map<string, string>> {
  const raw = await readFile(peoplePath(root), 'utf8').catch(() => '[]')
  const list = parseJson(raw)
  const out = new Map<string, string>()
  const items: unknown[] = Array.isArray(list) ? list : []
  for (const p of items)
    if (
      typeof p === 'object' &&
      p !== null &&
      'id' in p &&
      'name' in p &&
      typeof p.id === 'string' &&
      typeof p.name === 'string'
    )
      out.set(p.id, p.name)
  return out
}

/**
 * Turns each non-empty person note into a global memory (pinned for the user and the AI), once:
 * a memory that already has the title is left alone. Returns the titles it created.
 */
export async function importPeopleNotes(root: string): Promise<string[]> {
  const files = await readdir(peopleNotesDir(root)).catch(() => [])
  const known = await names(root)
  const made: string[] = []
  for (const file of files.filter((f) => f.endsWith('.md')).toSorted()) {
    const id = path.basename(file, '.md')
    const body = (await readFile(path.join(peopleNotesDir(root), file), 'utf8').catch(() => '')).trim()
    if (!body) continue
    const title = titleOf(id, known.get(id) ?? id)
    try {
      await createMemory(globalMemoryDir(root), 'global', {
        title,
        type: id === 'me' || id === 'ai' ? 'preference' : 'fact',
        pinned: id === 'me' || id === 'ai',
        description: `From the old note about @${id}`,
        body,
      })
      made.push(title)
    } catch (err) {
      // Already imported (or written by hand): keep it as it is.
      if (statusOf(err) !== 409) throw err
    }
  }
  return made
}
