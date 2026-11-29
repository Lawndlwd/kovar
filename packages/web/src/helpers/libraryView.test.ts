import { describe, expect, it } from 'vitest'

import type { StudioFile } from '../types/studio'
import { fileMeta, filesTotal, LIBRARY_FILTER, libraryFiles } from './libraryView'

const file = (over: Partial<StudioFile>): StudioFile => ({
  id: 'f',
  folderId: null,
  pieceId: null,
  name: 'a.png',
  mime: 'image/png',
  size: 1024,
  storage: 'disk',
  uploadedBy: 'u1',
  createdAt: 0,
  ...over,
})

const ids = (xs: StudioFile[]) => xs.map((x) => x.id)

describe('libraryFiles', () => {
  const files = [
    file({ id: '1', name: 'cut.mp4', mime: 'video/mp4', createdAt: 3, size: 10, pieceId: 'p' }),
    file({ id: '2', name: 'logo.png', createdAt: 2, size: 30, uploadedBy: 'u2' }),
    file({ id: '3', name: 'beat.mp3', mime: 'audio/mpeg', createdAt: 1, size: 20 }),
  ]
  it('keeps every file newest first by default', () =>
    expect(ids(libraryFiles(files, LIBRARY_FILTER))).toEqual(['1', '2', '3']))
  it('keeps one kind', () => expect(ids(libraryFiles(files, { ...LIBRARY_FILTER, kind: 'audio' }))).toEqual(['3']))
  it('keeps one uploader', () => expect(ids(libraryFiles(files, { ...LIBRARY_FILTER, by: 'u2' }))).toEqual(['2']))
  it('keeps files on a piece, or not on one', () => {
    expect(ids(libraryFiles(files, { ...LIBRARY_FILTER, piece: 'yes' }))).toEqual(['1'])
    expect(ids(libraryFiles(files, { ...LIBRARY_FILTER, piece: 'no' }))).toEqual(['2', '3'])
  })
  it('searches names', () => expect(ids(libraryFiles(files, { ...LIBRARY_FILTER, words: ' LOGO ' }))).toEqual(['2']))
  it('sorts by name or size', () => {
    expect(ids(libraryFiles(files, { ...LIBRARY_FILTER, sort: 'name' }))).toEqual(['3', '1', '2'])
    expect(ids(libraryFiles(files, { ...LIBRARY_FILTER, sort: 'size' }))).toEqual(['2', '3', '1'])
    expect(ids(libraryFiles(files, { ...LIBRARY_FILTER, sort: 'oldest' }))).toEqual(['3', '2', '1'])
  })
})

describe('filesTotal', () => {
  it('counts and adds up sizes', () =>
    expect(filesTotal([file({ size: 1024 }), file({ size: 1024 })])).toBe('2 FILES · 2 KB'))
  it('says none', () => expect(filesTotal([])).toBe('0 FILES'))
})

describe('fileMeta', () => {
  const now = new Date(2026, 10, 29, 12)
  it('says today', () =>
    expect(fileMeta(file({ createdAt: new Date(2026, 10, 29, 9).getTime() }), now)).toBe('TODAY · 1 KB'))
  it('says the day otherwise', () =>
    expect(fileMeta(file({ createdAt: new Date(2026, 10, 27, 9).getTime() }), now)).toBe('NOV 27 · 1 KB'))
})
