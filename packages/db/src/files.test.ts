import { describe, expect, it } from 'vitest'

import { openDatabase } from './database.js'
import { FileStore, safeFileName } from './files.js'
import { PieceStore } from './pieces.js'
import { SprintStore } from './sprints.js'
import { StudioStore } from './studios.js'
import { UserStore } from './users.js'

function studio() {
  const db = openDatabase(':memory:')
  new UserStore(db).create('u1', 'h1', { name: 'Sam', role: 'owner' })
  const studios = new StudioStore(db)
  studios.create('prod', 'Prod', 'u1')
  const series = studios.addSeries('prod', { key: 'VID', name: 'Videos' })
  const piece = new PieceStore(db).create('prod', { seriesId: series.id, title: 'A' }, 'u1')
  return { db, piece, files: new FileStore(db), sprints: new SprintStore(db), pieces: new PieceStore(db) }
}

describe('library files', () => {
  it('keep a safe name, show once uploaded, and follow their piece and folder', () => {
    const { files, piece } = studio()
    const f = files.add(
      'prod',
      { name: '../../etc/passwd', mime: '', size: 10, storage: 's3', pieceId: piece.id },
      'u1',
    )
    expect(f).toMatchObject({ name: 'passwd', mime: 'application/octet-stream', state: 'uploading' })
    expect(f.key).toBe(`studios/prod/${f.id}/passwd`)
    expect(files.list('prod')).toEqual([])
    files.ready(f.id, 12)
    expect(files.forPiece(piece.id).map((x) => x.size)).toEqual([12])
    const logos = files.addFolder('prod', 'Logos')
    expect(() => files.addFolder('prod', 'logos')).toThrow('already a folder')
    files.update(f.id, { folderId: logos.id })
    files.removeFolder(logos.id)
    expect(files.get(f.id)?.folderId).toBeNull()
  })

  it('name files safely', () => {
    expect(safeFileName('a/b\\c.mp4')).toBe('c.mp4')
    expect(safeFileName('..')).toBe('file')
    expect(safeFileName('ok\u0000.png')).toBe('ok.png')
  })
})

describe('sprints', () => {
  it('check their dates, take typed progress within them, and pass unfinished pieces on', () => {
    const { sprints, pieces, piece } = studio()
    expect(() => sprints.add('prod', { name: 'X', starts: '2026-12-10', ends: '2026-12-01' })).toThrow('ends after')
    const now = sprints.add('prod', { name: '10k', starts: '2026-11-26', ends: '2026-12-26', target: 10_000 })
    const next = sprints.add('prod', { name: 'Next', starts: '2026-12-27', ends: '2027-01-25' })
    sprints.setCount(now.id, '2026-11-28', 640, 'u1')
    sprints.setCount(now.id, '2026-11-28', 700, 'u1')
    expect(sprints.counts(now.id).map((c) => c.value)).toEqual([700])
    expect(() => sprints.setCount(now.id, '2027-01-01', 1, 'u1')).toThrow('outside')
    pieces.update(piece.id, { sprintId: now.id })
    expect(sprints.movePieces(now.id, next.id, [piece.id])).toBe(1)
    expect(pieces.get(piece.id)?.sprintId).toBe(next.id)
    sprints.remove(next.id)
    expect(pieces.get(piece.id)?.sprintId).toBeNull()
  })
})
