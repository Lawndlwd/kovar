/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { inTransaction } from './database.js'
import { studioError } from './errors.js'
import { isRecord, jsonArray, newId, strings } from './json.js'
import type {
  Channel,
  Series,
  SeriesField,
  Stage,
  StageKind,
  Studio,
  StudioMember,
  StudioRole,
  TemplatePage,
} from './studio-types.js'

type ChannelRow = {
  id: string
  studio_id: string
  name: string
  dir: string
  counter: string | null
  per_day_min: number | null
  per_day_max: number | null
  platforms: string
  next_number: number
  position: number
  about: string
  audience: string
  language: string
  voice: string
  pillars: string
}
type SeriesRow = {
  id: string
  studio_id: string
  key: string
  name: string
  format: string
  channel_id: string | null
  pages: string
  fields: string
  next_seq: number
  position: number
}
type StageRow = {
  id: string
  studio_id: string
  name: string
  kind: string
  review: number
  back_to: string | null
  numbers: number
  done_by: string
  position: number
}

const STAGE_KINDS: readonly StageKind[] = ['idea', 'make', 'post', 'live']
const ROLES: readonly StudioRole[] = ['owner', 'producer', 'reviewer', 'viewer']

const toChannel = (r: ChannelRow): Channel => ({
  id: r.id,
  studioId: r.studio_id,
  name: r.name,
  dir: r.dir === 'rtl' ? 'rtl' : 'ltr',
  counter: r.counter,
  perDayMin: r.per_day_min,
  perDayMax: r.per_day_max,
  platforms: strings(jsonArray(r.platforms)),
  nextNumber: r.next_number,
  position: r.position,
  about: r.about,
  audience: r.audience,
  language: r.language,
  voice: r.voice,
  pillars: strings(jsonArray(r.pillars)),
})

const toPages = (text: string): TemplatePage[] =>
  jsonArray(text).flatMap((p) =>
    isRecord(p) && typeof p.name === 'string' ? [{ name: p.name, body: typeof p.body === 'string' ? p.body : '' }] : [],
  )

const toFields = (text: string): SeriesField[] =>
  jsonArray(text).flatMap((f) =>
    isRecord(f) && typeof f.id === 'string' && typeof f.name === 'string'
      ? [{ id: f.id, name: f.name, type: f.type === 'link' || f.type === 'number' ? f.type : 'text' }]
      : [],
  )

const toSeries = (r: SeriesRow): Series => ({
  id: r.id,
  studioId: r.studio_id,
  key: r.key,
  name: r.name,
  format: r.format,
  channelId: r.channel_id,
  pages: toPages(r.pages),
  fields: toFields(r.fields),
  nextSeq: r.next_seq,
  position: r.position,
})

const toStage = (r: StageRow): Stage => ({
  id: r.id,
  studioId: r.studio_id,
  name: r.name,
  kind: STAGE_KINDS.find((k) => k === r.kind) ?? 'make',
  review: r.review === 1,
  backTo: r.back_to,
  numbers: r.numbers === 1,
  doneBy: r.done_by,
  position: r.position,
})

/** A channel's context columns, in table order (about, audience, language, voice, pillars). */
const context = (c: ChannelInput) =>
  [
    c.about?.trim() ?? '',
    c.audience?.trim() ?? '',
    c.language?.trim() ?? '',
    c.voice?.trim() ?? '',
    JSON.stringify((c.pillars ?? []).map((p) => p.trim()).filter(Boolean)),
  ] as const

export type ChannelInput = {
  name: string
  dir?: 'ltr' | 'rtl'
  counter?: string | null
  perDayMin?: number | null
  perDayMax?: number | null
  platforms: string[]
  /** What it is about: the topic, the angle, what makes it different. */
  about?: string
  /** Who it is for. */
  audience?: string
  /** The language its pieces are in ("English", "Arabic"…). */
  language?: string
  /** How it sounds: tone, style, words to use or avoid. */
  voice?: string
  /** The few recurring themes it covers. */
  pillars?: string[]
}

export type SeriesInput = {
  key: string
  name: string
  format?: string
  channelId?: string | null
  pages?: TemplatePage[]
  fields?: SeriesField[]
}

export type StageInput = {
  id?: string
  name: string
  kind: StageKind
  review?: boolean
  backTo?: string | null
  numbers?: boolean
  doneBy?: string
}

export type StudioConfig = { studio: Studio; channels: Channel[]; series: Series[]; stages: Stage[] }

/** The pipeline a new studio starts with: what most short-form studios do. Editable afterwards. */
const DEFAULT_STAGES: StageInput[] = [
  { name: 'Idea', kind: 'idea', doneBy: 'Anyone' },
  { name: 'Script', kind: 'make', review: true, doneBy: 'Writer' },
  { name: 'Production', kind: 'make', numbers: true, doneBy: 'Editor' },
  { name: 'Final check', kind: 'make', review: true, doneBy: 'Reviewer' },
  { name: 'To post', kind: 'post', doneBy: 'Publisher' },
  { name: 'Live', kind: 'live', doneBy: 'Publisher' },
]

/** A studio's settings: its channels, series and pipeline, and who works in it. */
export class StudioStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  /** A new studio with its owner and the default pipeline ("Final check" sends back to "Production"). */
  create(id: string, name: string, ownerId: string): Studio {
    const createdAt = this.now()
    inTransaction(this.db, () => {
      this.db.prepare('INSERT INTO studios (id, name, created_at) VALUES (?, ?, ?)').run(id, name, createdAt)
      this.db.prepare("INSERT INTO studio_members (studio_id, user_id, role) VALUES (?, ?, 'owner')").run(id, ownerId)
      const ids = DEFAULT_STAGES.map(() => newId())
      const production = ids[2] ?? null
      DEFAULT_STAGES.forEach((s, i) =>
        this.insertStage(id, { ...s, id: ids[i], ...(s.name === 'Final check' ? { backTo: production } : {}) }, i),
      )
    })
    return { id, name, createdAt }
  }

  get(id: string): Studio | undefined {
    const r = this.db.prepare('SELECT * FROM studios WHERE id = ?').get(id) as
      | { id: string; name: string; created_at: number }
      | undefined
    return r ? { id: r.id, name: r.name, createdAt: r.created_at } : undefined
  }

  /** Every studio, by name. */
  list(): Studio[] {
    return (
      this.db.prepare('SELECT * FROM studios ORDER BY name COLLATE NOCASE').all() as Array<{
        id: string
        name: string
        created_at: number
      }>
    ).map((r) => ({ id: r.id, name: r.name, createdAt: r.created_at }))
  }

  rename(id: string, name: string): void {
    this.db.prepare('UPDATE studios SET name = ? WHERE id = ?').run(name, id)
  }

  config(id: string): StudioConfig | undefined {
    const studio = this.get(id)
    if (!studio) return undefined
    return { studio, channels: this.channels(id), series: this.series(id), stages: this.stages(id) }
  }

  // ── channels ──

  channels(studioId: string): Channel[] {
    return (
      this.db
        .prepare('SELECT * FROM channels WHERE studio_id = ? ORDER BY position, name')
        .all(studioId) as ChannelRow[]
    ).map(toChannel)
  }

  channel(id: string): Channel | undefined {
    const r = this.db.prepare('SELECT * FROM channels WHERE id = ?').get(id) as ChannelRow | undefined
    return r ? toChannel(r) : undefined
  }

  addChannel(studioId: string, input: ChannelInput): Channel {
    const id = newId()
    const position = this.channels(studioId).length
    this.db
      .prepare(
        `INSERT INTO channels (id, studio_id, name, dir, counter, per_day_min, per_day_max, platforms, position,
           about, audience, language, voice, pillars)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        studioId,
        input.name,
        input.dir ?? 'ltr',
        input.counter ?? null,
        input.perDayMin ?? null,
        input.perDayMax ?? null,
        JSON.stringify(input.platforms),
        position,
        ...context(input),
      )
    const c = this.channel(id)
    if (!c) throw new Error('channel not saved')
    return c
  }

  updateChannel(id: string, input: ChannelInput): Channel | undefined {
    this.db
      .prepare(
        `UPDATE channels SET name = ?, dir = ?, counter = ?, per_day_min = ?, per_day_max = ?, platforms = ?,
           about = ?, audience = ?, language = ?, voice = ?, pillars = ? WHERE id = ?`,
      )
      .run(
        input.name,
        input.dir ?? 'ltr',
        input.counter ?? null,
        input.perDayMin ?? null,
        input.perDayMax ?? null,
        JSON.stringify(input.platforms),
        ...context(input),
        id,
      )
    return this.channel(id)
  }

  /** Removes a channel; its pieces and series keep existing, without a channel. */
  removeChannel(id: string): boolean {
    return Number(this.db.prepare('DELETE FROM channels WHERE id = ?').run(id).changes) > 0
  }

  // ── series ──

  series(studioId: string): Series[] {
    return (
      this.db.prepare('SELECT * FROM series WHERE studio_id = ? ORDER BY position, name').all(studioId) as SeriesRow[]
    ).map(toSeries)
  }

  oneSeries(id: string): Series | undefined {
    const r = this.db.prepare('SELECT * FROM series WHERE id = ?').get(id) as SeriesRow | undefined
    return r ? toSeries(r) : undefined
  }

  addSeries(studioId: string, input: SeriesInput): Series {
    const id = newId()
    this.db
      .prepare(
        `INSERT INTO series (id, studio_id, key, name, format, channel_id, pages, fields, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        studioId,
        input.key,
        input.name,
        input.format ?? 'video',
        input.channelId ?? null,
        JSON.stringify(input.pages ?? [{ name: 'Brief', body: '' }]),
        JSON.stringify(input.fields ?? []),
        this.series(studioId).length,
      )
    const s = this.oneSeries(id)
    if (!s) throw new Error('series not saved')
    return s
  }

  updateSeries(id: string, input: SeriesInput): Series | undefined {
    const cur = this.oneSeries(id)
    if (!cur) return undefined
    this.db
      .prepare('UPDATE series SET key = ?, name = ?, format = ?, channel_id = ?, pages = ?, fields = ? WHERE id = ?')
      .run(
        input.key,
        input.name,
        input.format ?? cur.format,
        input.channelId === undefined ? cur.channelId : input.channelId,
        JSON.stringify(input.pages ?? cur.pages),
        JSON.stringify(input.fields ?? cur.fields),
        id,
      )
    return this.oneSeries(id)
  }

  /** Removes a series that has no pieces; false when it has some (they need it for their keys). */
  removeSeries(id: string): boolean {
    const used = this.db.prepare('SELECT 1 FROM pieces WHERE series_id = ? LIMIT 1').get(id)
    if (used) return false
    return Number(this.db.prepare('DELETE FROM series WHERE id = ?').run(id).changes) > 0
  }

  // ── pipeline ──

  stages(studioId: string): Stage[] {
    return (
      this.db.prepare('SELECT * FROM stages WHERE studio_id = ? ORDER BY position').all(studioId) as StageRow[]
    ).map(toStage)
  }

  stage(id: string): Stage | undefined {
    const r = this.db.prepare('SELECT * FROM stages WHERE id = ?').get(id) as StageRow | undefined
    return r ? toStage(r) : undefined
  }

  /**
   * Replaces the pipeline with `stages`, in that order: existing ids are updated, new ones added,
   * missing ones removed. Throws when a removed stage still holds pieces, or no stage is an idea stage.
   */
  setStages(studioId: string, stages: StageInput[]): Stage[] {
    if (!stages.some((s) => s.kind === 'idea'))
      throw studioError(400, 'The pipeline needs a stage where pieces start (Idea)')
    inTransaction(this.db, () => {
      const keep = new Set(stages.flatMap((s) => (s.id ? [s.id] : [])))
      for (const old of this.stages(studioId)) {
        if (keep.has(old.id)) continue
        const used = this.db.prepare('SELECT COUNT(*) AS n FROM pieces WHERE stage_id = ?').get(old.id) as { n: number }
        if (used.n > 0) throw studioError(409, `“${old.name}” still holds ${used.n} piece(s): move them first`)
        this.db.prepare('DELETE FROM stages WHERE id = ?').run(old.id)
      }
      stages.forEach((s, i) => {
        if (s.id && this.stage(s.id)) {
          this.db
            .prepare(
              'UPDATE stages SET name = ?, kind = ?, review = ?, back_to = ?, numbers = ?, done_by = ?, position = ? WHERE id = ?',
            )
            .run(s.name, s.kind, s.review ? 1 : 0, s.backTo ?? null, s.numbers ? 1 : 0, s.doneBy ?? '', i, s.id)
        } else this.insertStage(studioId, s, i)
      })
    })
    return this.stages(studioId)
  }

  private insertStage(studioId: string, s: StageInput, position: number) {
    this.db
      .prepare(
        `INSERT INTO stages (id, studio_id, name, kind, review, back_to, numbers, done_by, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        s.id ?? newId(),
        studioId,
        s.name,
        s.kind,
        s.review ? 1 : 0,
        s.backTo ?? null,
        s.numbers ? 1 : 0,
        s.doneBy ?? '',
        position,
      )
  }

  // ── members ──

  members(studioId: string): StudioMember[] {
    const rows = this.db.prepare('SELECT * FROM studio_members WHERE studio_id = ?').all(studioId) as Array<{
      studio_id: string
      user_id: string
      role: string
      channels: string
    }>
    return rows.map((r) => ({
      studioId: r.studio_id,
      userId: r.user_id,
      role: ROLES.find((x) => x === r.role) ?? 'viewer',
      channels: strings(jsonArray(r.channels)),
    }))
  }

  member(studioId: string, userId: string): StudioMember | undefined {
    return this.members(studioId).find((m) => m.userId === userId)
  }

  /** Adds or updates a member; `channels` empty = sees every channel. */
  setMember(studioId: string, userId: string, role: StudioRole, channels: string[] = []): void {
    this.db
      .prepare(
        `INSERT INTO studio_members (studio_id, user_id, role, channels) VALUES (?, ?, ?, ?)
         ON CONFLICT (studio_id, user_id) DO UPDATE SET role = excluded.role, channels = excluded.channels`,
      )
      .run(studioId, userId, role, JSON.stringify(channels))
  }

  removeMember(studioId: string, userId: string): void {
    this.db.prepare('DELETE FROM studio_members WHERE studio_id = ? AND user_id = ?').run(studioId, userId)
  }
}
