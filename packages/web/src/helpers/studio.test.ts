import { describe, expect, it } from 'vitest'

import { ApiError } from '../api'
import { pieceOf } from '../test/studio'
import type { Member, PieceEvent, PieceSummary, Stage } from '../types/studio'
import {
  backTargets,
  byStage,
  canDo,
  channelShort,
  counterPreview,
  eventLine,
  formatLabel,
  isForbidden,
  mentionPeople,
  nameOf,
  nextNumberLabel,
  sameTitle,
  stageNameOf,
} from './studio'

const stage = (id: string, position: number): Stage => ({
  id,
  name: id,
  kind: 'make',
  review: false,
  backTo: null,
  numbers: false,
  doneBy: '',
  position,
})

const piece = (id: string, stageId: string, updatedAt: number, dropped = false): PieceSummary => ({
  id,
  key: id,
  title: id,
  seriesId: 's',
  format: 'video',
  channelId: null,
  stageId,
  number: null,
  numberLabel: null,
  approval: 'none',
  posts: [],
  postAt: null,
  sprintId: null,
  dropped,
  cover: null,
  views: null,
  follows: null,
  createdAt: 0,
  updatedAt,
})

const members: Member[] = [{ userId: 'u1', name: 'Rita', role: 'reviewer', channels: [], handle: 'rita' }]

describe('studio helpers', () => {
  it('follow the role matrix', () => {
    expect(canDo('reviewer', 'review')).toBe(true)
    expect(canDo('reviewer', 'make')).toBe(false)
    expect(canDo('producer', 'members')).toBe(false)
  })

  it('preview a running number only when it has {n}', () => {
    expect(counterPreview('CASE #{n}', 12)).toBe('CASE #12')
    expect(counterPreview('CASE', 12)).toBe('')
    expect(counterPreview(null, 1)).toBe('')
  })

  it('offer members by handle, then the agents, to mention', () => {
    expect(mentionPeople(members).map((p) => p.id)).toEqual(['rita', 'ai'])
    const agents = [{ handle: 'claude-code', name: 'Claude Code · Mac' }]
    expect(mentionPeople(members, agents).map((p) => p.id)).toEqual(['rita', 'ai', 'claude-code'])
  })

  it('name agents and people', () => {
    expect(nameOf(members, 'u1')).toBe('Rita')
    expect(nameOf(members, 'ai')).toBe('AI')
    expect(nameOf(members, 'claude-code')).toBe('claude-code')
    expect(nameOf(members, null)).toBe('Someone')
  })

  it('write activity lines', () => {
    const e: PieceEvent = {
      id: 'e',
      kind: 'sent-back',
      userId: 'u1',
      text: 'Hook is slow',
      videoAt: null,
      data: { from: 'Script', to: 'Script' },
      createdAt: 0,
    }
    expect(eventLine(e, members)).toBe('Rita sent it back to Script: Hook is slow')
  })

  it('group pieces by stage, newest first, hiding dropped ones unless asked', () => {
    const stages = [stage('a', 0), stage('b', 1)]
    const list = [piece('old', 'a', 1), piece('new', 'a', 2), piece('gone', 'b', 3, true)]
    expect(
      byStage(list, stages)
        .get('a')
        ?.map((p) => p.id),
    ).toEqual(['new', 'old'])
    expect(byStage(list, stages).get('b')).toEqual([])
    expect(
      byStage(list, stages, true)
        .get('b')
        ?.map((p) => p.id),
    ).toEqual(['gone'])
  })

  it('send back only to this stage or an earlier one', () => {
    const stages = [stage('a', 0), stage('b', 1), stage('c', 2)]
    expect(backTargets(stages, stage('b', 1)).map((s) => s.id)).toEqual(['a', 'b'])
  })
})

describe('isForbidden', () => {
  it('is a 403 from the api, nothing else', () => {
    expect(isForbidden(new ApiError(403, 'Not a member', null))).toBe(true)
    expect(isForbidden(new ApiError(404, 'No studio', null))).toBe(false)
    expect(isForbidden(new Error('offline'))).toBe(false)
  })
})

describe('channelShort', () => {
  it('is the language code, else the start of the name', () => {
    expect(channelShort({ name: 'English', language: 'en' })).toBe('EN')
    expect(channelShort({ name: 'Arabic', language: 'Levantine Arabic' })).toBe('AR')
  })
})

describe('nextNumberLabel', () => {
  it('fills the counter with the next number', () =>
    expect(nextNumberLabel({ counter: 'CASE #{n}', nextNumber: 14 })).toBe('CASE #14'))
  it('is null without a counter', () => expect(nextNumberLabel({ counter: null, nextNumber: 3 })).toBeNull())
})

describe('sameTitle', () => {
  it('finds a live piece of the series with that title, whatever the case', () => {
    const pieces = [pieceOf({ id: 'a', seriesId: 's', title: 'Octopuses have three hearts' })]
    expect(sameTitle(pieces, 's', ' octopuses HAVE three hearts ')?.id).toBe('a')
    expect(sameTitle(pieces, 'other', 'Octopuses have three hearts')).toBeUndefined()
  })
  it('ignores dropped pieces and empty titles', () => {
    const pieces = [pieceOf({ seriesId: 's', title: 'X', dropped: true })]
    expect(sameTitle(pieces, 's', 'X')).toBeUndefined()
    expect(sameTitle(pieces, 's', '  ')).toBeUndefined()
  })
})

describe('stageNameOf and formatLabel', () => {
  it('names a stage, or nothing when unknown', () => {
    const studio = { stages: [stage('Script', 1)] }
    expect(stageNameOf(studio, 'Script')).toBe('Script')
    expect(stageNameOf(studio, 'nope')).toBe('')
  })
  it('capitalizes a format', () => expect(formatLabel('carousel')).toBe('Carousel'))
})
