import type { DatabaseSync } from 'node:sqlite'

import { FileStore, PieceStore, type StudioFile } from '@kovar/db'
import { httpError, notFound } from '@kovar/jobs'
import { type Request, Router } from 'express'

import { FileCreateBody, FilePatchBody, LibraryFolderBody } from '../body.js'
import { seesChannel } from './access.js'
import { type Actor, param, studioContext } from './context.js'
import { disposition, type FileStorage, REDIRECT_CACHE } from './file-storage.js'
import { fileView } from './view.js'

/** Kinds a browser shows inline from this server; anything else is downloaded. */
const INLINE = /^(image\/(png|jpe?g|gif|webp|avif)|video\/|audio\/|application\/pdf$)/

/**
 * The studio's Library under /files and /folders: list, upload (straight to the bucket, or through
 * here to disk without one), read, rename, move, attach to a piece, delete.
 */
export function filesRoutes(
  db: DatabaseSync,
  actorOf: (req: Request) => Actor | undefined,
  storage: FileStorage,
  maxUpload: number,
): Router {
  const r = Router({ mergeParams: true })
  const { ctx } = studioContext(db, actorOf)
  const files = new FileStore(db)
  const pieces = new PieceStore(db)

  /** Files on pieces in channels the caller can't see stay hidden from them. */
  const visible = (f: StudioFile, channels: string[]) => {
    if (!f.pieceId) return true
    const p = pieces.get(f.pieceId)
    return !p || seesChannel(channels, p.channelId)
  }

  /** A file of this studio the caller can see. */
  async function fileCtx(req: Request, action: Parameters<typeof ctx>[1]) {
    const c = await ctx(req, action)
    const file = files.get(param(req, 'fileId'))
    if (!file || file.studioId !== c.ws.name || !visible(file, c.channels)) throw notFound('Unknown file')
    return { ...c, file }
  }

  /** A piece of this studio the caller can see, or null for none. */
  const checkPiece = (studioId: string, channels: string[], pieceId: string | null | undefined) => {
    if (!pieceId) return
    const p = pieces.get(pieceId)
    if (!p || p.studioId !== studioId || !seesChannel(channels, p.channelId)) throw notFound('Unknown piece')
  }
  const checkFolder = (studioId: string, folderId: string | null | undefined) => {
    if (folderId && files.folder(folderId)?.studioId !== studioId) throw notFound('Unknown folder')
  }

  r.get('/files', async (req, res) => {
    const c = await ctx(req, 'read')
    res.json({
      storage: storage.kind,
      maxUpload,
      folders: files.folders(c.ws.name),
      files: files
        .list(c.ws.name)
        .filter((f) => visible(f, c.channels))
        .map(fileView),
    })
  })

  r.post('/files', async (req, res) => {
    const c = await ctx(req, 'make')
    const body = FileCreateBody.parse(req.body)
    if (body.size > maxUpload) throw httpError(413, 'This file is bigger than the upload limit')
    checkPiece(c.ws.name, c.channels, body.pieceId)
    checkFolder(c.ws.name, body.folderId)
    const file = files.add(c.ws.name, { ...body, storage: storage.kind }, c.actor.id)
    const upload =
      storage.kind === 's3' ? storage.upload(file) : storage.upload(file, `${req.baseUrl}/files/${file.id}/content`)
    res.status(201).json({ file: fileView(file), upload })
  })

  // Without a bucket: the bytes come through here, to disk.
  r.put('/files/:fileId/content', async (req, res) => {
    const c = await fileCtx(req, 'make')
    if (storage.kind !== 'disk') throw httpError(404, 'Files go to the bucket')
    if (c.file.state !== 'uploading' || c.file.uploadedBy !== c.actor.id) throw httpError(409, 'Already uploaded')
    if (Number(req.headers['content-length'] ?? 0) > maxUpload) {
      res.setHeader('Connection', 'close')
      throw httpError(413, 'This file is bigger than the upload limit')
    }
    const size = await storage.write(c.file, req, maxUpload)
    const file = files.ready(c.file.id, size)
    c.changed()
    res.json(fileView(file))
  })

  // With a bucket: the browser says it's done; the bucket says how big it is.
  r.post('/files/:fileId/done', async (req, res) => {
    const c = await fileCtx(req, 'make')
    if (c.file.state === 'ready') {
      res.json(fileView(c.file))
      return
    }
    const size = await storage.size(c.file)
    if (size === null) throw httpError(409, "The file didn't arrive: upload it again")
    const file = files.ready(c.file.id, size)
    c.changed()
    res.json(fileView(file))
  })

  r.get('/files/:fileId/raw', async (req, res) => {
    const c = await fileCtx(req, 'read')
    if (c.file.state !== 'ready') throw notFound('Still uploading')
    const download = req.query.download === '1' || !INLINE.test(c.file.mime)
    // A file never changes once uploaded: the browser may keep its redirect (and its bytes) a while.
    res.setHeader('Cache-Control', REDIRECT_CACHE)
    if (storage.kind === 's3') {
      res.redirect(302, storage.read(c.file, download))
      return
    }
    // Served from this origin: never as a page that could run scripts. A PDF goes without `sandbox`,
    // which would stop the browser's PDF viewer; it still loads nothing and can only be framed by kovar.
    res.setHeader(
      'Content-Security-Policy',
      c.file.mime === 'application/pdf'
        ? "default-src 'none'; frame-ancestors 'self'"
        : "default-src 'none'; img-src 'self'; media-src 'self'; sandbox",
    )
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Disposition', disposition(download ? 'attachment' : 'inline', c.file.name))
    res.type(c.file.mime)
    res.sendFile(storage.path(c.file), { dotfiles: 'allow', cacheControl: false })
  })

  r.patch('/files/:fileId', async (req, res) => {
    const c = await fileCtx(req, 'make')
    const patch = FilePatchBody.parse(req.body)
    checkPiece(c.ws.name, c.channels, patch.pieceId)
    checkFolder(c.ws.name, patch.folderId)
    const file = files.update(c.file.id, patch)
    c.changed()
    res.json(fileView(file))
  })

  r.delete('/files/:fileId', async (req, res) => {
    const c = await fileCtx(req, 'make')
    await storage.remove(c.file)
    files.remove(c.file.id)
    c.changed()
    res.status(204).end()
  })

  r.post('/folders', async (req, res) => {
    const c = await ctx(req, 'make')
    const folder = files.addFolder(c.ws.name, LibraryFolderBody.parse(req.body).name)
    c.changed()
    res.status(201).json(folder)
  })

  r.delete('/folders/:folderId', async (req, res) => {
    const c = await ctx(req, 'make')
    const folder = files.folder(param(req, 'folderId'))
    if (folder?.studioId !== c.ws.name) throw notFound('Unknown folder')
    files.removeFolder(folder.id)
    c.changed()
    res.status(204).end()
  })

  return r
}
