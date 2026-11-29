/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { inTransaction } from './database.js'
import { studioError } from './errors.js'
import { jsonObject, newId } from './json.js'
import { EventStore } from './piece-events.js'
import type { Decision, Piece, Stage } from './studio-types.js'
import { StudioStore } from './studios.js'

type PieceRow = {
  id: string
  studio_id: string
  series_id: string
  seq: number
  title: string
  channel_id: string | null
  stage_id: string
  number: number | null
  decision: string | null
  decided_at: number | null
  post_at: string | null
  sprint_id: string | null
  fields: string
  dropped_at: number | null
  dropped_reason: string | null
  created_by: string
  created_at: number
  updated_at: number
}

const toPiece = (r: PieceRow): Piece => ({
  id: r.id,
  studioId: r.studio_id,
  seriesId: r.series_id,
  seq: r.seq,
  title: r.title,
  channelId: r.channel_id,
  stageId: r.stage_id,
  number: r.number,
  decision: r.decision === 'approved' || r.decision === 'sent-back' ? r.decision : null,
  decidedAt: r.decided_at,
  postAt: r.post_at,
  sprintId: r.sprint_id,
  fields: Object.fromEntries(
    Object.entries(jsonObject(r.fields)).filter((e): e is [string, string] => typeof e[1] === 'string'),
  ),
  droppedAt: r.dropped_at,
  droppedReason: r.dropped_reason,
  createdBy: r.created_by,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

export type PieceInput = {
  seriesId: string
  title: string
  /** Default: the series' channel. */
  channelId?: string | null
  /** The stage it starts in (the board's "+ Add" under a column). Default: the Idea stage. */
  stageId?: string
  /** Text placed on top of the first template page (the description typed when creating it). */
  description?: string
  fields?: Record<string, string>
}

export type PiecePatch = {
  title?: string
  channelId?: string | null
  postAt?: string | null
  sprintId?: string | null
  fields?: Record<string, string>
}

/**
 * Pieces and how they move through the pipeline. Every change is recorded as an event, so the
 * piece's activity shows who did what, from the web, the phone or an agent.
 */
export class PieceStore {
  private readonly studios: StudioStore
  private readonly events: EventStore

  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {
    this.studios = new StudioStore(db, now)
    this.events = new EventStore(db, now)
  }

  get(id: string): Piece | undefined {
    const r = this.db.prepare('SELECT * FROM pieces WHERE id = ?').get(id) as PieceRow | undefined
    return r ? toPiece(r) : undefined
  }

  /** Every piece of a studio, dropped ones included (the views filter them). */
  list(studioId: string): Piece[] {
    return (
      this.db.prepare('SELECT * FROM pieces WHERE studio_id = ? ORDER BY updated_at DESC').all(studioId) as PieceRow[]
    ).map(toPiece)
  }

  /** A same-titled piece in the series, ignoring case and dropped pieces. */
  sameTitle(seriesId: string, title: string): Piece | undefined {
    const r = this.db
      .prepare('SELECT * FROM pieces WHERE series_id = ? AND lower(title) = lower(?) AND dropped_at IS NULL LIMIT 1')
      .get(seriesId, title.trim()) as PieceRow | undefined
    return r ? toPiece(r) : undefined
  }

  /** A new piece in the first idea stage, with the series' template pages; its key is the series key + the next number. */
  create(studioId: string, input: PieceInput, by: string): Piece {
    const series = this.studios.oneSeries(input.seriesId)
    if (!series || series.studioId !== studioId) throw studioError(404, 'Unknown series')
    const title = input.title.trim()
    if (!title) throw studioError(400, 'A piece needs a title')
    if (this.sameTitle(series.id, title)) throw studioError(409, `${series.name} already has a piece called “${title}”`)
    const stages = this.studios.stages(studioId)
    const idea = input.stageId ? stages.find((s) => s.id === input.stageId) : stages.find((s) => s.kind === 'idea')
    if (!idea)
      throw studioError(input.stageId ? 404 : 409, input.stageId ? 'Unknown stage' : 'The pipeline has no Idea stage')
    const id = newId()
    const now = this.now()
    inTransaction(this.db, () => {
      this.db.prepare('UPDATE series SET next_seq = next_seq + 1 WHERE id = ?').run(series.id)
      this.db
        .prepare(
          `INSERT INTO pieces (id, studio_id, series_id, seq, title, channel_id, stage_id, fields, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          studioId,
          series.id,
          series.nextSeq,
          title,
          input.channelId === undefined ? series.channelId : input.channelId,
          idea.id,
          JSON.stringify(input.fields ?? {}),
          by,
          now,
          now,
        )
      const pages = series.pages.length > 0 ? series.pages : [{ name: 'Brief', body: '' }]
      pages.forEach((p, i) => {
        const top = i === 0 && input.description?.trim() ? `${input.description.trim()}\n\n` : ''
        this.db
          .prepare(
            'INSERT INTO piece_pages (id, piece_id, name, body, position, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          )
          .run(newId(), id, p.name, `${top}${p.body.replaceAll('{title}', title)}`, i, by, now)
      })
      this.events.add(id, 'created', by)
    })
    const piece = this.get(id)
    if (!piece) throw new Error('piece not saved')
    return piece
  }

  update(id: string, patch: PiecePatch): Piece {
    const cur = this.require(id)
    this.db
      .prepare(
        'UPDATE pieces SET title = ?, channel_id = ?, post_at = ?, sprint_id = ?, fields = ?, updated_at = ? WHERE id = ?',
      )
      .run(
        patch.title?.trim() || cur.title,
        patch.channelId === undefined ? cur.channelId : patch.channelId,
        patch.postAt === undefined ? cur.postAt : patch.postAt,
        patch.sprintId === undefined ? cur.sprintId : patch.sprintId,
        JSON.stringify(patch.fields ?? cur.fields),
        this.now(),
        id,
      )
    return this.require(id)
  }

  /** Moves a piece to `stageId` (any stage, by hand). Entering a numbering stage gives it its channel's next number. */
  move(id: string, stageId: string, by: string): Piece {
    const piece = this.require(id)
    const stage = this.studios.stage(stageId)
    if (!stage || stage.studioId !== piece.studioId) throw studioError(404, 'Unknown stage')
    inTransaction(this.db, () => this.enter(piece, stage, by, null))
    return this.require(id)
  }

  /** Approves a piece waiting in a review stage: it goes on to the next stage. */
  approve(id: string, by: string): Piece {
    const piece = this.require(id)
    const stages = this.studios.stages(piece.studioId)
    const i = stages.findIndex((s) => s.id === piece.stageId)
    const here = stages[i]
    if (!here?.review) throw studioError(409, 'This piece is not waiting for a review')
    const next = stages[i + 1]
    if (!next) throw studioError(409, 'There is no stage after this one')
    inTransaction(this.db, () => {
      this.events.add(id, 'approved', by, '', { stage: here.name })
      this.enter(piece, next, by, 'approved')
    })
    return this.require(id)
  }

  /**
   * Sends a piece in a review stage back, with what to change: to `toStageId` (this stage or an
   * earlier one; default the stage's own back-to). It shows "sent back" until a new version arrives.
   */
  sendBack(id: string, note: string, by: string, toStageId?: string): Piece {
    const piece = this.require(id)
    if (!note.trim()) throw studioError(400, 'Say what to change when sending it back')
    const stages = this.studios.stages(piece.studioId)
    const here = stages.find((s) => s.id === piece.stageId)
    if (!here?.review) throw studioError(409, 'This piece is not waiting for a review')
    const target = stages.find((s) => s.id === (toStageId ?? here.backTo ?? here.id))
    if (!target || target.position > here.position)
      throw studioError(400, 'It can only go back to this stage or an earlier one')
    inTransaction(this.db, () => {
      this.events.add(id, 'sent-back', by, note.trim(), { from: here.name, to: target.name })
      this.enter(piece, target, by, 'sent-back')
    })
    return this.require(id)
  }

  /** Takes a piece off the board. Not when a post is live: posts are real, mark them gone instead. */
  drop(id: string, reason: string, by: string): Piece {
    this.require(id)
    const live = this.db.prepare("SELECT 1 FROM posts WHERE piece_id = ? AND state = 'live' LIMIT 1").get(id)
    if (live) throw studioError(409, 'This piece is live somewhere: mark its posts gone instead of dropping it')
    const now = this.now()
    this.db
      .prepare('UPDATE pieces SET dropped_at = ?, dropped_reason = ?, updated_at = ? WHERE id = ?')
      .run(now, reason, now, id)
    this.events.add(id, 'dropped', by, reason)
    return this.require(id)
  }

  restore(id: string, by: string): Piece {
    this.require(id)
    this.db
      .prepare('UPDATE pieces SET dropped_at = NULL, dropped_reason = NULL, updated_at = ? WHERE id = ?')
      .run(this.now(), id)
    this.events.add(id, 'restored', by)
    return this.require(id)
  }

  /** Marks the piece as changed (a page was saved), so a sent-back piece reads as a new version. */
  touch(id: string): void {
    this.db.prepare('UPDATE pieces SET updated_at = ? WHERE id = ?').run(this.now(), id)
  }

  private enter(piece: Piece, stage: Stage, by: string, given: Decision | null) {
    const now = this.now()
    // Arriving in a review stage means waiting for that review, unless it was sent back to it.
    const decision = stage.review && given === 'approved' ? null : given
    let number = piece.number
    if (stage.numbers && number === null && piece.channelId) {
      const ch = this.studios.channel(piece.channelId)
      if (ch?.counter) {
        number = ch.nextNumber
        this.db.prepare('UPDATE channels SET next_number = next_number + 1 WHERE id = ?').run(ch.id)
        this.events.add(piece.id, 'number', by, '', { number, channel: ch.name })
      }
    }
    this.db
      .prepare('UPDATE pieces SET stage_id = ?, number = ?, decision = ?, decided_at = ?, updated_at = ? WHERE id = ?')
      .run(stage.id, number, decision, decision ? now : null, now, piece.id)
    if (stage.id !== piece.stageId) this.events.add(piece.id, 'stage', by, '', { stage: stage.name })
    if (stage.kind === 'post' && piece.channelId) {
      const ch = this.studios.channel(piece.channelId)
      for (const platform of ch?.platforms ?? [])
        this.db
          .prepare('INSERT OR IGNORE INTO posts (id, piece_id, platform) VALUES (?, ?, ?)')
          .run(newId(), piece.id, platform)
    }
  }

  private require(id: string): Piece {
    const p = this.get(id)
    if (!p) throw studioError(404, 'Unknown piece')
    return p
  }
}
