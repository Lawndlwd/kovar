import { describe, expect, it } from 'vitest'

import { pieceOf, stageOf } from '../test/studio'
import type { PieceEvent } from '../types/studio'
import { pieceBanner, piecePipeline } from './pieceStatus'

const stages = [
  stageOf({ id: 'idea', name: 'Idea', kind: 'idea', position: 0 }),
  stageOf({ id: 'script', name: 'Script', kind: 'make', review: true, position: 1 }),
  stageOf({ id: 'prod', name: 'Production', kind: 'make', position: 2 }),
  stageOf({ id: 'final', name: 'Final check', kind: 'make', review: true, position: 3 }),
  stageOf({ id: 'post', name: 'To post', kind: 'post', position: 4 }),
  stageOf({ id: 'live', name: 'Live', kind: 'live', position: 5 }),
]
const now = new Date(2026, 10, 28, 9)
const base = { stages, events: [], members: [], me: 'u', canReview: true, canPost: true, canMake: true, now }
const at = (id: string) => stages.find((s) => s.id === id)

describe('piece banner', () => {
  it('asks you to approve the first review by name, a later one plainly', () => {
    const script = pieceBanner({
      ...base,
      piece: pieceOf({ stageId: 'script', approval: 'waiting' }),
      stage: at('script'),
    })
    expect(script).toMatchObject({
      tone: 'go',
      label: 'SCRIPT · REVIEW STEP',
      primary: { label: 'APPROVE SCRIPT' },
      back: true,
    })
    const final = pieceBanner({
      ...base,
      piece: pieceOf({ stageId: 'final', approval: 'waiting' }),
      stage: at('final'),
    })
    expect(final.primary?.label).toBe('APPROVE')
    const notMine = pieceBanner({
      ...base,
      canReview: false,
      piece: pieceOf({ stageId: 'final', approval: 'waiting' }),
      stage: at('final'),
    })
    expect(notMine).toMatchObject({ tone: 'calm', primary: null, back: false })
  })

  it('says who sent it back and their note', () => {
    const events: PieceEvent[] = [
      {
        id: 'e',
        kind: 'sent-back',
        userId: 'u',
        text: 'Start on the result.',
        videoAt: null,
        data: { to: 'Script' },
        createdAt: now.getTime() - 120_000,
      },
    ]
    const b = pieceBanner({
      ...base,
      events,
      piece: pieceOf({ stageId: 'script', approval: 'sent-back' }),
      stage: at('script'),
    })
    expect(b.tone).toBe('bad')
    expect(b.label).toBe('SCRIPT · SENT BACK BY YOU · 2 MIN AGO')
    expect(b.text).toBe('Waiting for a new version. Your note: “Start on the result.”')
  })

  it('asks you to post it, then shows how far it went live', () => {
    const post = pieceBanner({
      ...base,
      piece: pieceOf({ stageId: 'post', postAt: '2026-11-28 18:00' }),
      stage: at('post'),
    })
    expect(post).toMatchObject({ label: 'TO POST · SUGGESTED TODAY 18:00', primary: { label: 'I POSTED IT' } })
    const posts = [
      { platform: 'youtube', state: 'live' as const, postedAt: 1 },
      { platform: 'tiktok', state: 'todo' as const, postedAt: null },
    ]
    expect(pieceBanner({ ...base, piece: pieceOf({ stageId: 'live', posts }), stage: at('live') }).label).toBe(
      'LIVE · 1 OF 2 PLATFORMS',
    )
  })
})

describe('piece pipeline', () => {
  it('marks the stages behind as done, this one now, the rest next', () => {
    const steps = piecePipeline({
      ...base,
      piece: pieceOf({ stageId: 'final', approval: 'waiting', createdAt: new Date(2026, 10, 25).getTime() }),
      stage: at('final'),
    })
    expect(steps.map((s) => `${s.state}:${s.note}`)).toEqual([
      'done:NOV 25',
      'done:APPROVED',
      'done:NOV 25',
      'now:WAITS FOR YOU',
      'next:',
      'next:',
    ])
    expect(steps[1]?.name).toBe('Script · review')
  })
})
