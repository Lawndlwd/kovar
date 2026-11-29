import { describe, expect, it } from 'vitest'

import type { PieceSummary, Stage, StudioFile } from '../types/studio'
import { linkTargets } from './links'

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

const piece = (over: Partial<PieceSummary>): PieceSummary => ({
  id: 'p',
  key: 'V-1',
  title: 'T',
  seriesId: 's',
  format: 'video',
  channelId: null,
  stageId: 'st',
  number: null,
  numberLabel: null,
  approval: 'none',
  posts: [],
  postAt: null,
  sprintId: null,
  dropped: false,
  cover: null,
  views: null,
  follows: null,
  createdAt: 0,
  updatedAt: 0,
  ...over,
})

const stages: Stage[] = [
  { id: 'st', name: 'Script', kind: 'make', review: false, backTo: null, numbers: false, doneBy: '', position: 0 },
]

describe('linkTargets', () => {
  it('lists the newest files first, then the other live pieces with their stage', () => {
    const out = linkTargets(
      'me',
      [
        file({ id: 'old', name: 'logo.png', createdAt: 1 }),
        file({ id: 'new', name: 'cut.mp4', mime: 'video/mp4', createdAt: 2 }),
      ],
      [
        piece({ id: 'here' }),
        piece({ id: 'other', key: 'BIX-3', title: 'Emu war' }),
        piece({ id: 'gone', dropped: true }),
      ],
      stages,
      'here',
    )
    expect(out.map((t) => [t.kind, t.label, t.meta])).toEqual([
      ['file', 'cut.mp4', 'VIDEO'],
      ['file', 'logo.png', 'IMAGE'],
      ['piece', 'BIX-3 · Emu war', 'SCRIPT'],
    ])
    expect(out[0]?.href).toBe('/kovar/api/ws/me/studio/files/new/raw')
    expect(out[2]?.href).toBe('/w/me/studio/pieces/other')
  })
})
