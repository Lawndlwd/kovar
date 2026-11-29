import { randomUUID } from 'node:crypto'
import { access, link, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { notFound } from '../errors.js'
export const exists = (p: string) =>
  access(p).then(
    () => true,
    () => false,
  )

/**
 * A markdown file name taken from a request: `x.md` directly inside its folder, not hidden.
 * Anything else is reported as an unknown `what` (404), never resolved on disk.
 */
export function checkMdFile(file: string, what: string): string {
  if (!file.endsWith('.md') || file.includes('/') || file.includes('\\') || file.startsWith('.')) {
    throw notFound(`Unknown ${what} "${file}"`)
  }
  return file
}

/** Names of the visible `.md` files directly inside `dir` (none when it doesn't exist). */
export async function listMdFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  return entries.filter((e) => e.isFile() && e.name.endsWith('.md') && !e.name.startsWith('.')).map((e) => e.name)
}

/** A JSON file's parsed content. Rejects when it is missing or malformed. */
export async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await readFile(file, 'utf8'))
}

/**
 * Writes `file` all at once: readers (the api, the scheduler, the AI) see the old content or the
 * new, never half a file, even if the process dies mid-write. The temp file is hidden, so file
 * lists never show it. With `exclusive`, an existing `file` is left alone and EEXIST is thrown.
 */
export async function writeFileAtomic(
  file: string,
  data: string | Uint8Array,
  opts: { exclusive?: boolean } = {},
): Promise<void> {
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${randomUUID()}.tmp`)
  await writeFile(tmp, data)
  try {
    // A hard link fails when the name is taken, so creation stays first-writer-wins.
    if (opts.exclusive) await link(tmp, file)
    else await rename(tmp, file)
  } finally {
    await rm(tmp, { force: true })
  }
}

/** Pretty-printed JSON with a trailing newline. */
export async function writeJson(file: string, value: unknown): Promise<void> {
  await writeFileAtomic(file, `${JSON.stringify(value, null, 2)}\n`)
}
