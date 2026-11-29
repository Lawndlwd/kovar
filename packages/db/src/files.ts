/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { studioError } from './errors.js'
import { newId } from './json.js'
import type { FileStorage, StudioFile, StudioFolder } from './studio-types.js'

type FileRow = {
  id: string
  studio_id: string
  folder_id: string | null
  piece_id: string | null
  name: string
  mime: string
  size: number
  storage: string
  key: string
  state: string
  uploaded_by: string
  created_at: number
}

type FolderRow = { id: string; studio_id: string; name: string; created_at: number }

const toFile = (r: FileRow): StudioFile => ({
  id: r.id,
  studioId: r.studio_id,
  folderId: r.folder_id,
  pieceId: r.piece_id,
  name: r.name,
  mime: r.mime,
  size: r.size,
  storage: r.storage === 's3' ? 's3' : 'disk',
  key: r.key,
  state: r.state === 'ready' ? 'ready' : 'uploading',
  uploadedBy: r.uploaded_by,
  createdAt: r.created_at,
})

const toFolder = (r: FolderRow): StudioFolder => ({
  id: r.id,
  studioId: r.studio_id,
  name: r.name,
  createdAt: r.created_at,
})

/** A file name safe as the last part of a storage key: no folders, no control characters. */
export function safeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? ''
  // Code units, not code points: surrogate halves are above 32, so emoji come back whole.
  const clean = base
    .split('')
    .filter((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) !== 127)
    .join('')
    .trim()
    .slice(0, 160)
  return clean && clean !== '.' && clean !== '..' ? clean : 'file'
}

export type FileInput = {
  name: string
  mime: string
  size: number
  storage: FileStorage
  folderId?: string | null
  pieceId?: string | null
}

/** The studio's Library: its files (the bytes are in S3 or on disk, rows here) and their folders. */
export class FileStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  folders(studioId: string): StudioFolder[] {
    return (
      this.db.prepare('SELECT * FROM studio_folders WHERE studio_id = ? ORDER BY name').all(studioId) as FolderRow[]
    ).map(toFolder)
  }

  folder(id: string): StudioFolder | undefined {
    const r = this.db.prepare('SELECT * FROM studio_folders WHERE id = ?').get(id) as FolderRow | undefined
    return r ? toFolder(r) : undefined
  }

  addFolder(studioId: string, name: string): StudioFolder {
    const clean = name.trim()
    if (!clean) throw studioError(400, 'A folder needs a name')
    if (this.folders(studioId).some((f) => f.name.toLowerCase() === clean.toLowerCase()))
      throw studioError(409, `There is already a folder called “${clean}”`)
    const id = newId()
    this.db
      .prepare('INSERT INTO studio_folders (id, studio_id, name, created_at) VALUES (?, ?, ?, ?)')
      .run(id, studioId, clean, this.now())
    return { id, studioId, name: clean, createdAt: this.now() }
  }

  /** Removes a folder; its files stay, at the top of the Library. */
  removeFolder(id: string): boolean {
    return Number(this.db.prepare('DELETE FROM studio_folders WHERE id = ?').run(id).changes) > 0
  }

  /** Every file of a studio, newest first (unfinished uploads left out). */
  list(studioId: string): StudioFile[] {
    return (
      this.db
        .prepare("SELECT * FROM studio_files WHERE studio_id = ? AND state = 'ready' ORDER BY created_at DESC")
        .all(studioId) as FileRow[]
    ).map(toFile)
  }

  forPiece(pieceId: string): StudioFile[] {
    return (
      this.db
        .prepare("SELECT * FROM studio_files WHERE piece_id = ? AND state = 'ready' ORDER BY created_at DESC")
        .all(pieceId) as FileRow[]
    ).map(toFile)
  }

  get(id: string): StudioFile | undefined {
    const r = this.db.prepare('SELECT * FROM studio_files WHERE id = ?').get(id) as FileRow | undefined
    return r ? toFile(r) : undefined
  }

  /** A file about to be uploaded: its key is `studios/<studio>/<id>/<name>`. */
  add(studioId: string, input: FileInput, by: string): StudioFile {
    const id = newId()
    const name = safeFileName(input.name)
    this.db
      .prepare(
        `INSERT INTO studio_files (id, studio_id, folder_id, piece_id, name, mime, size, storage, key, uploaded_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        studioId,
        input.folderId ?? null,
        input.pieceId ?? null,
        name,
        input.mime || 'application/octet-stream',
        input.size,
        input.storage,
        `studios/${studioId}/${id}/${name}`,
        by,
        this.now(),
      )
    return this.require(id)
  }

  /** The bytes arrived: the file shows in the Library, with the size the storage reports. */
  ready(id: string, size: number): StudioFile {
    this.db.prepare("UPDATE studio_files SET state = 'ready', size = ? WHERE id = ?").run(size, id)
    return this.require(id)
  }

  update(id: string, patch: { name?: string; folderId?: string | null; pieceId?: string | null }): StudioFile {
    const cur = this.require(id)
    this.db
      .prepare('UPDATE studio_files SET name = ?, folder_id = ?, piece_id = ? WHERE id = ?')
      .run(
        patch.name === undefined ? cur.name : safeFileName(patch.name),
        patch.folderId === undefined ? cur.folderId : patch.folderId,
        patch.pieceId === undefined ? cur.pieceId : patch.pieceId,
        id,
      )
    return this.require(id)
  }

  remove(id: string): boolean {
    return Number(this.db.prepare('DELETE FROM studio_files WHERE id = ?').run(id).changes) > 0
  }

  /** Uploads started before `before` that never finished. */
  stale(before: number): StudioFile[] {
    return (
      this.db
        .prepare("SELECT * FROM studio_files WHERE state = 'uploading' AND created_at < ?")
        .all(before) as FileRow[]
    ).map(toFile)
  }

  private require(id: string): StudioFile {
    const f = this.get(id)
    if (!f) throw studioError(404, 'Unknown file')
    return f
  }
}
