/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { studioError } from './errors.js'
import { newId } from './json.js'
import type { Sprint, SprintCount } from './studio-types.js'

type SprintRow = {
  id: string
  studio_id: string
  name: string
  starts: string
  ends: string
  goal: string
  target: number | null
  target_label: string
  created_at: number
}

const toSprint = (r: SprintRow): Sprint => ({
  id: r.id,
  studioId: r.studio_id,
  name: r.name,
  starts: r.starts,
  ends: r.ends,
  goal: r.goal,
  target: r.target,
  targetLabel: r.target_label,
  createdAt: r.created_at,
})

const DAY = /^\d{4}-\d{2}-\d{2}$/

export type SprintInput = {
  name: string
  starts: string
  ends: string
  goal?: string
  target?: number | null
  targetLabel?: string
}

/** A studio's sprints: a goal over a few weeks, its pieces, and progress typed day by day. */
export class SprintStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  list(studioId: string): Sprint[] {
    return (
      this.db.prepare('SELECT * FROM sprints WHERE studio_id = ? ORDER BY starts, name').all(studioId) as SprintRow[]
    ).map(toSprint)
  }

  get(id: string): Sprint | undefined {
    const r = this.db.prepare('SELECT * FROM sprints WHERE id = ?').get(id) as SprintRow | undefined
    return r ? toSprint(r) : undefined
  }

  add(studioId: string, input: SprintInput): Sprint {
    const id = newId()
    const s = this.clean(input)
    this.db
      .prepare(
        `INSERT INTO sprints (id, studio_id, name, starts, ends, goal, target, target_label, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, studioId, s.name, s.starts, s.ends, s.goal, s.target, s.targetLabel, this.now())
    return this.require(id)
  }

  update(id: string, input: SprintInput): Sprint {
    this.require(id)
    const s = this.clean(input)
    this.db
      .prepare('UPDATE sprints SET name = ?, starts = ?, ends = ?, goal = ?, target = ?, target_label = ? WHERE id = ?')
      .run(s.name, s.starts, s.ends, s.goal, s.target, s.targetLabel, id)
    return this.require(id)
  }

  /** Removes a sprint; its pieces stay, in no sprint. */
  remove(id: string): boolean {
    return Number(this.db.prepare('DELETE FROM sprints WHERE id = ?').run(id).changes) > 0
  }

  counts(sprintId: string): SprintCount[] {
    return this.db
      .prepare('SELECT sprint_id AS sprintId, day, value, by FROM sprint_counts WHERE sprint_id = ? ORDER BY day')
      .all(sprintId) as SprintCount[]
  }

  /** The progress count on `day` (within the sprint); null clears it. */
  setCount(sprintId: string, day: string, value: number | null, by: string): void {
    const s = this.require(sprintId)
    if (!DAY.test(day) || day < s.starts || day > s.ends) throw studioError(400, 'That day is outside the sprint')
    if (value === null) this.db.prepare('DELETE FROM sprint_counts WHERE sprint_id = ? AND day = ?').run(sprintId, day)
    else
      this.db
        .prepare(
          `INSERT INTO sprint_counts (sprint_id, day, value, by) VALUES (?, ?, ?, ?)
           ON CONFLICT (sprint_id, day) DO UPDATE SET value = excluded.value, by = excluded.by`,
        )
        .run(sprintId, day, value, by)
  }

  /** Moves `pieceIds` from one sprint to another (or to none): what wasn't finished goes on. */
  movePieces(from: string, to: string | null, pieceIds: string[]): number {
    let n = 0
    const stmt = this.db.prepare('UPDATE pieces SET sprint_id = ? WHERE id = ? AND sprint_id = ?')
    for (const id of pieceIds) n += Number(stmt.run(to, id, from).changes)
    return n
  }

  private clean(input: SprintInput) {
    const name = input.name.trim()
    if (!name) throw studioError(400, 'A sprint needs a name')
    if (!DAY.test(input.starts) || !DAY.test(input.ends)) throw studioError(400, 'Dates are YYYY-MM-DD')
    if (input.ends < input.starts) throw studioError(400, 'A sprint ends after it starts')
    return {
      name,
      starts: input.starts,
      ends: input.ends,
      goal: input.goal?.trim() ?? '',
      target: input.target ?? null,
      targetLabel: input.targetLabel?.trim() ?? '',
    }
  }

  private require(id: string): Sprint {
    const s = this.get(id)
    if (!s) throw studioError(404, 'Unknown sprint')
    return s
  }
}
