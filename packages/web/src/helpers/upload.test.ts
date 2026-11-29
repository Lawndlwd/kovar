import { describe, expect, it, vi } from 'vitest'

import { api } from '../api'
import type { StudioFile } from '../types/studio'
import { coverFile, fileKind, fileMarkdown, fileSize, type Put, uploadFile } from './upload'

const file = (over: Partial<StudioFile> = {}): StudioFile => ({
  id: 'f1',
  folderId: null,
  pieceId: null,
  name: 'logo [v2].png',
  mime: 'image/png',
  size: 10,
  storage: 's3',
  uploadedBy: 'u1',
  createdAt: 0,
  ...over,
})

describe('uploadFile', () => {
  it('asks where to send the bytes, sends them, then confirms', async () => {
    const target = { url: 'https://bucket/x', method: 'PUT' as const, headers: { 'content-type': 'image/png' } }
    const create = vi.spyOn(api, 'createFile').mockResolvedValue({ file: file(), upload: target })
    const done = vi.spyOn(api, 'fileDone').mockResolvedValue(file({ size: 3 }))
    const put = vi.fn<Put>(async (_t, _b, onProgress) => onProgress(1))
    const progress: number[] = []
    const out = await uploadFile(
      'me',
      new File(['abc'], 'a.png', { type: 'image/png' }),
      { pieceId: 'p1' },
      (d) => progress.push(d),
      put,
    )
    expect(create).toHaveBeenCalledWith('me', { name: 'a.png', mime: 'image/png', size: 3, pieceId: 'p1' })
    expect(put.mock.calls[0]?.[0]).toBe(target)
    expect(done).toHaveBeenCalledWith('me', 'f1')
    expect(progress).toEqual([1])
    expect(out.size).toBe(3)
  })

  it("doesn't confirm a file whose bytes never arrived", async () => {
    vi.spyOn(api, 'createFile').mockResolvedValue({ file: file(), upload: { url: '/x', method: 'PUT', headers: {} } })
    const done = vi.spyOn(api, 'fileDone')
    const put = vi.fn<Put>(async () => {
      throw new Error('Upload failed (403)')
    })
    await expect(uploadFile('me', new File(['a'], 'a.png'), {}, () => {}, put)).rejects.toThrow('403')
    expect(done).not.toHaveBeenCalled()
  })
})

describe('file helpers', () => {
  it('sort files into kinds', () => {
    expect(['video/mp4', 'image/png', 'audio/mpeg', 'application/pdf', 'application/zip'].map(fileKind)).toEqual([
      'video',
      'image',
      'audio',
      'doc',
      'other',
    ])
  })

  it('write sizes for people', () => {
    expect([12, 2048, 43_000_000, 5 * 1024 ** 3].map(fileSize)).toEqual(['12 B', '2.0 KB', '41 MB', '5.0 GB'])
  })

  it('drop pictures as images and other files as links, at their lasting address', () => {
    expect(fileMarkdown('me', file())).toBe('![logo v2.png](/kovar/api/ws/me/studio/files/f1/raw)')
    expect(fileMarkdown('me', file({ mime: 'video/mp4', name: 'cut.mp4' }))).toBe(
      '[cut.mp4](/kovar/api/ws/me/studio/files/f1/raw)',
    )
  })

  it('take the first video as the cover, else the first image', () => {
    const doc = file({ id: 'd', mime: 'application/pdf' })
    const img = file({ id: 'i', mime: 'image/png' })
    const vid = file({ id: 'v', mime: 'video/mp4' })
    expect(coverFile([doc, img, vid])?.id).toBe('v')
    expect(coverFile([doc, img])?.id).toBe('i')
    expect(coverFile([doc])).toBeUndefined()
  })
})
