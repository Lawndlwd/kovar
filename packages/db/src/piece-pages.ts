/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { studioError } from './errors.js'
import { newId } from './json.js'
import type { PiecePage } from './studio-types.js'

type PageRow = {
  id: string
  piece_id: string
  name: string
  body: string
  position: number
  version: number
  updated_by: string | null
  updated_at: number
}

const toPage = (r: PageRow): PiecePage => ({
  id: r.id,
  pieceId: r.piece_id,
  name: r.name,
  body: r.body,
  position: r.position,
  version: r.version,
  updatedBy: r.updated_by,
  updatedAt: r.updated_at,
})

/** A conflict that carries the page as it is now, so the editor can show both versions. */
const pageConflict = (current: PiecePage) =>
  Object.assign(studioError(409, `${current.name} was changed while you were typing`), { current })

/** A piece's pages (brief, script…): markdown, saved whole, one version number per save. */
export class PageStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  forPiece(pieceId: string): PiecePage[] {
    return (
      this.db.prepare('SELECT * FROM piece_pages WHERE piece_id = ? ORDER BY position, name').all(pieceId) as PageRow[]
    ).map(toPage)
  }

  get(id: string): PiecePage | undefined {
    const r = this.db.prepare('SELECT * FROM piece_pages WHERE id = ?').get(id) as PageRow | undefined
    return r ? toPage(r) : undefined
  }

  add(pieceId: string, name: string, by: string): PiecePage {
    const clean = name.trim()
    if (!clean) throw studioError(400, 'A page needs a name')
    if (this.forPiece(pieceId).some((p) => p.name.toLowerCase() === clean.toLowerCase()))
      throw studioError(409, `There is already a page called “${clean}”`)
    const id = newId()
    this.db
      .prepare(
        'INSERT INTO piece_pages (id, piece_id, name, body, position, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(id, pieceId, clean, '', this.forPiece(pieceId).length, by, this.now())
    const page = this.get(id)
    if (!page) throw new Error('page not saved')
    return page
  }

  /**
   * Saves a page's text. `baseVersion` is the version the writer started from: when someone else
   * saved since, nothing is written and a 409 carries the current page.
   */
  save(id: string, body: string, baseVersion: number, by: string): PiecePage {
    const cur = this.get(id)
    if (!cur) throw studioError(404, 'Unknown page')
    if (cur.version !== baseVersion && cur.body !== body) throw pageConflict(cur)
    if (cur.body === body) return cur
    this.db
      .prepare('UPDATE piece_pages SET body = ?, version = version + 1, updated_by = ?, updated_at = ? WHERE id = ?')
      .run(body, by, this.now(), id)
    const page = this.get(id)
    if (!page) throw new Error('page not saved')
    return page
  }

  rename(id: string, name: string): PiecePage {
    const cur = this.get(id)
    if (!cur) throw studioError(404, 'Unknown page')
    const clean = name.trim()
    if (!clean) throw studioError(400, 'A page needs a name')
    this.db.prepare('UPDATE piece_pages SET name = ? WHERE id = ?').run(clean, id)
    return { ...cur, name: clean }
  }

  remove(id: string): boolean {
    return Number(this.db.prepare('DELETE FROM piece_pages WHERE id = ?').run(id).changes) > 0
  }
}
