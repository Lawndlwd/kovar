import { describe, expect, it } from 'vitest'

import { openDatabase } from './database.js'
import { NotificationStore } from './notifications.js'
import { EventStore } from './piece-events.js'
import { PageStore } from './piece-pages.js'
import { PieceStore } from './pieces.js'
import { PostStore } from './posts.js'
import { StudioStore } from './studios.js'
import { UserStore } from './users.js'

/** A studio "prod" owned by u1, with an English channel (running number "CASE #{n}") and a BIX series. */
function studio() {
  const db = openDatabase(':memory:')
  new UserStore(db).create('u1', 'h1', { name: 'Sam', role: 'owner' })
  const studios = new StudioStore(db)
  studios.create('prod', 'Prod', 'u1')
  const en = studios.addChannel('prod', { name: 'English', counter: 'CASE #{n}', platforms: ['youtube', 'tiktok'] })
  const bix = studios.addSeries('prod', {
    key: 'BIX',
    name: 'BIX',
    channelId: en.id,
    pages: [
      { name: 'Brief', body: '# {title}\n\n## Sources' },
      { name: 'Script', body: '' },
    ],
  })
  const stages = studios.stages('prod')
  const byName = (n: string) => {
    const s = stages.find((x) => x.name === n)
    if (!s) throw new Error(n)
    return s
  }
  return {
    db,
    studios,
    en,
    bix,
    byName,
    pieces: new PieceStore(db),
    pages: new PageStore(db),
    posts: new PostStore(db),
    events: new EventStore(db),
  }
}

describe('a new studio', () => {
  it('starts with its owner and the default pipeline', () => {
    const { studios, byName } = studio()
    expect(studios.stages('prod').map((s) => [s.name, s.kind, s.review])).toEqual([
      ['Idea', 'idea', false],
      ['Script', 'make', true],
      ['Production', 'make', false],
      ['Final check', 'make', true],
      ['To post', 'post', false],
      ['Live', 'live', false],
    ])
    expect(byName('Final check').backTo).toBe(byName('Production').id)
    expect(studios.member('prod', 'u1')?.role).toBe('owner')
  })

  it('keeps what each channel is about, for the team and the AI', () => {
    const { studios, en } = studio()
    expect(en).toMatchObject({ about: '', pillars: [] })
    const c = studios.updateChannel(en.id, {
      name: 'English',
      platforms: ['youtube'],
      about: '  True crime cases explained in 60 seconds ',
      audience: 'Curious 18–34',
      language: 'English',
      voice: 'Calm, factual',
      pillars: ['Cold cases', ' ', 'Heists'],
    })
    expect(c).toMatchObject({
      about: 'True crime cases explained in 60 seconds',
      audience: 'Curious 18–34',
      language: 'English',
      voice: 'Calm, factual',
      pillars: ['Cold cases', 'Heists'],
    })
  })

  it("won't remove a stage that holds pieces, or lose its idea stage", () => {
    const { studios, pieces, bix, byName } = studio()
    pieces.create('prod', { seriesId: bix.id, title: 'A' }, 'u1')
    const rest = studios.stages('prod').filter((s) => s.name !== 'Idea')
    expect(() => studios.setStages('prod', rest)).toThrow('needs a stage where pieces start')
    const withoutIdea = studios
      .stages('prod')
      .map((s) => ({ id: s.id, name: s.name, kind: s.name === 'Idea' ? ('make' as const) : s.kind }))
    expect(() => studios.setStages('prod', withoutIdea)).toThrow('needs a stage')
    const keep = studios.stages('prod').filter((s) => s.id !== byName('Idea').id)
    expect(() => studios.setStages('prod', [...keep, { name: 'Ideas', kind: 'idea' }])).toThrow('still holds 1 piece')
  })
})

describe('pieces', () => {
  it('get a key, the series template pages and the description on top of the first page', () => {
    const { pieces, pages, bix, byName } = studio()
    const p = pieces.create(
      'prod',
      { seriesId: bix.id, title: 'Free AI editor', description: 'Use the real repo.' },
      'u1',
    )
    expect(p).toMatchObject({ seq: 1, stageId: byName('Idea').id, number: null })
    expect(pages.forPiece(p.id).map((x) => [x.name, x.body])).toEqual([
      ['Brief', 'Use the real repo.\n\n# Free AI editor\n\n## Sources'],
      ['Script', ''],
    ])
    expect(pieces.create('prod', { seriesId: bix.id, title: 'Next' }, 'u1').seq).toBe(2)
    expect(() => pieces.create('prod', { seriesId: bix.id, title: 'free ai EDITOR' }, 'u1')).toThrow('already has')
  })

  it('start in the stage they were added under, or the Idea stage', () => {
    const { pieces, bix, byName } = studio()
    const made = pieces.create(
      'prod',
      { seriesId: bix.id, title: 'Straight to script', stageId: byName('Script').id },
      'u1',
    )
    expect(made.stageId).toBe(byName('Script').id)
    expect(() => pieces.create('prod', { seriesId: bix.id, title: 'Nowhere', stageId: 'nope' }, 'u1')).toThrow(
      'Unknown stage',
    )
  })

  it('go through review: approve moves on, the number comes at Production, send back returns with a note', () => {
    const { pieces, events, bix, byName } = studio()
    const p = pieces.create('prod', { seriesId: bix.id, title: 'A' }, 'u1')
    expect(() => pieces.approve(p.id, 'u1')).toThrow('not waiting for a review')
    pieces.move(p.id, byName('Script').id, 'claude-code')
    expect(() => pieces.sendBack(p.id, ' ', 'u1')).toThrow('Say what to change')
    const back = pieces.sendBack(p.id, 'Hook is slow', 'u1')
    expect(back).toMatchObject({ stageId: byName('Script').id, decision: 'sent-back' })
    const approved = pieces.approve(p.id, 'u1')
    expect(approved).toMatchObject({ stageId: byName('Production').id, number: 1, decision: 'approved' })
    pieces.move(p.id, byName('Final check').id, 'claude-code')
    const fixed = pieces.sendBack(p.id, 'Sticker on the credit', 'u1')
    expect(fixed).toMatchObject({ stageId: byName('Production').id, number: 1 })
    expect(() => pieces.sendBack(p.id, 'x', 'u1', byName('Live').id)).toThrow('not waiting')
    expect(events.forPiece(p.id).map((e) => e.kind)).toEqual([
      'created',
      'stage',
      'sent-back',
      'approved',
      'number',
      'stage',
      'stage',
      'sent-back',
      'stage',
    ])
  })

  it('never reuse a running number, per channel', () => {
    const { pieces, bix, byName } = studio()
    const a = pieces.create('prod', { seriesId: bix.id, title: 'A' }, 'u1')
    const b = pieces.create('prod', { seriesId: bix.id, title: 'B' }, 'u1')
    pieces.move(a.id, byName('Production').id, 'u1')
    pieces.drop(a.id, 'not true', 'u1')
    expect(pieces.move(b.id, byName('Production').id, 'u1').number).toBe(2)
    pieces.move(b.id, byName('Idea').id, 'u1')
    expect(pieces.move(b.id, byName('Production').id, 'u1').number).toBe(2)
  })
})

describe('posts', () => {
  it('are listed for each platform when a piece is ready, and go live link by link', () => {
    const { pieces, posts, bix, byName } = studio()
    const p = pieces.create('prod', { seriesId: bix.id, title: 'A' }, 'u1')
    pieces.move(p.id, byName('To post').id, 'u1')
    expect(posts.forPiece(p.id).map((x) => [x.platform, x.state])).toEqual([
      ['tiktok', 'todo'],
      ['youtube', 'todo'],
    ])
    expect(posts.setLinks(p.id, { youtube: 'https://youtube.com/shorts/1' }, 'u1')).toEqual({ live: 1, total: 2 })
    expect(posts.setLinks(p.id, { tiktok: 'https://tiktok.com/@a/video/2' }, 'u1')).toEqual({ live: 2, total: 2 })
    expect(() => pieces.drop(p.id, 'x', 'u1')).toThrow('live somewhere')
  })

  it('keep numbers typed by hand over an automatic read', () => {
    const { pieces, posts, bix, byName } = studio()
    const p = pieces.create('prod', { seriesId: bix.id, title: 'A' }, 'u1')
    pieces.move(p.id, byName('To post').id, 'u1')
    const yt = posts.forPiece(p.id).find((x) => x.platform === 'youtube')
    if (!yt) throw new Error('no post')
    posts.setNumbers(yt.id, { hours: 24, views: 900 }, 'manual')
    posts.setNumbers(yt.id, { hours: 24, views: 10 }, 'vidiq')
    posts.setNumbers(yt.id, { hours: 48, views: 2000 }, 'vidiq')
    expect(posts.numbers([yt.id]).map((n) => [n.hours, n.views, n.source])).toEqual([
      [24, 900, 'manual'],
      [48, 2000, 'vidiq'],
    ])
    expect(() => posts.setNumbers(yt.id, { hours: 24 }, 'manual')).toThrow('at least one number')
  })
})

describe('pages', () => {
  it("refuse a save over someone else's newer version", () => {
    const { pieces, pages, bix } = studio()
    const p = pieces.create('prod', { seriesId: bix.id, title: 'A' }, 'u1')
    const [brief] = pages.forPiece(p.id)
    if (!brief) throw new Error('no page')
    const mine = pages.save(brief.id, 'v2 by me', brief.version, 'u1')
    expect(mine.version).toBe(brief.version + 1)
    expect(() => pages.save(brief.id, 'stale edit', brief.version, 'claude-code')).toThrow(
      'changed while you were typing',
    )
    expect(pages.save(brief.id, 'v3', mine.version, 'claude-code').body).toBe('v3')
  })
})

describe('notifications', () => {
  it('fold the same note on the same piece within a minute', () => {
    const { db, pieces, bix } = studio()
    let t = 1000
    const notes = new NotificationStore(db, () => t)
    const p = pieces.create('prod', { seriesId: bix.id, title: 'A' }, 'u1')
    const note = (text: string) =>
      notes.notify({ userId: 'u1', studioId: 'prod', pieceId: p.id, kind: 'mention', text, by: 'u2' })
    note('first')
    t += 30_000
    note('second')
    expect(notes.open('u1', 'prod').map((n) => n.text)).toEqual(['second'])
    t += 120_000
    note('third')
    expect(notes.open('u1', 'prod')).toHaveLength(2)
  })

  it('keep what was cleared, for the Done tab of the Inbox', () => {
    const { db, pieces, bix } = studio()
    let t = 1000
    const notes = new NotificationStore(db, () => t)
    const p = pieces.create('prod', { seriesId: bix.id, title: 'A' }, 'u1')
    notes.notify({ userId: 'u1', studioId: 'prod', pieceId: p.id, kind: 'mention', text: 'look', by: 'u2' })
    const [open] = notes.open('u1', 'prod')
    t = 5000
    expect(notes.done(open?.id ?? '', 'u1')).toBe(true)
    expect(notes.open('u1', 'prod')).toEqual([])
    expect(notes.recentlyDone('u1', 'prod', 0).map((n) => n.text)).toEqual(['look'])
    expect(notes.recentlyDone('u1', 'prod', 6000)).toEqual([])
  })
})
