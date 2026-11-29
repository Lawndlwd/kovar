import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

// ai-server/configure.mjs: merges kovar into an opencode config folder (run by Docker and ai-server/dev.sh).
const script = fileURLToPath(new URL('../../../ai-server/configure.mjs', import.meta.url))

/** A config folder whose skills/ already holds `existing`, `seeded` naming what kovar copied there. */
async function configDir(existing: string[], seeded: string[]) {
  const root = await mkdtemp(path.join(tmpdir(), 'configure-'))
  const skills = path.join(root, 'config', 'skills')
  for (const name of existing) {
    await mkdir(path.join(skills, name), { recursive: true })
    await writeFile(path.join(skills, name, 'SKILL.md'), `# ${name}\n`)
  }
  await mkdir(skills, { recursive: true })
  await writeFile(path.join(skills, '.kovar-seeded'), JSON.stringify(seeded))
  const shipped = path.join(root, 'shipped')
  await mkdir(path.join(shipped, 'studio'), { recursive: true })
  await writeFile(path.join(shipped, 'studio', 'SKILL.md'), '# studio\n')
  execFileSync('node', [script, path.join(root, 'config', 'opencode.json')], {
    env: { ...process.env, KOVAR_SKILLS_DIR: shipped },
    stdio: 'pipe',
  })
  const seededAfter: unknown = JSON.parse(await readFile(path.join(skills, '.kovar-seeded'), 'utf8'))
  return { skills, seededAfter }
}

describe('configure.mjs skills', () => {
  it('removes the skills kovar once seeded and no longer ships (messaging, kanban…), and forgets them', async () => {
    const { skills, seededAfter } = await configDir(
      ['studio', 'messaging', 'kanban'],
      ['studio', 'messaging', 'kanban'],
    )
    expect(existsSync(path.join(skills, 'messaging'))).toBe(false)
    expect(existsSync(path.join(skills, 'kanban'))).toBe(false)
    expect(existsSync(path.join(skills, 'studio'))).toBe(true)
    expect(seededAfter).toEqual(['studio'])
  })

  it("keeps a messaging skill the user made themselves, and still seeds kovar's skills", async () => {
    const { skills, seededAfter } = await configDir(['messaging'], [])
    expect(existsSync(path.join(skills, 'messaging', 'SKILL.md'))).toBe(true)
    expect(existsSync(path.join(skills, 'studio', 'SKILL.md'))).toBe(true)
    expect(seededAfter).toEqual(['studio'])
  })
})
