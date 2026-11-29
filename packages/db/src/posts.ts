/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

import { inTransaction } from './database.js'
import { studioError } from './errors.js'
import { newId } from './json.js'
import { EventStore } from './piece-events.js'
import type { Post, PostNumbers, PostState } from './studio-types.js'

type PostRow = {
  id: string
  piece_id: string
  platform: string
  url: string | null
  state: string
  posted_at: number | null
  posted_by: string | null
  note: string | null
}
type NumbersRow = {
  post_id: string
  hours: number
  views: number | null
  follows: number | null
  likes: number | null
  source: string
  read_at: number
}

const STATES: readonly PostState[] = ['todo', 'live', 'failed', 'gone']

const toPost = (r: PostRow): Post => ({
  id: r.id,
  pieceId: r.piece_id,
  platform: r.platform,
  url: r.url,
  state: STATES.find((s) => s === r.state) ?? 'todo',
  postedAt: r.posted_at,
  postedBy: r.posted_by,
  note: r.note,
})

const toNumbers = (r: NumbersRow): PostNumbers => ({
  postId: r.post_id,
  hours: r.hours,
  views: r.views,
  follows: r.follows,
  likes: r.likes,
  source: r.source,
  readAt: r.read_at,
})

export type NumbersInput = { hours: number; views?: number | null; follows?: number | null; likes?: number | null }

/** A piece's posts, one per platform, and their numbers. Kovar never posts: people paste the links. */
export class PostStore {
  private readonly events: EventStore

  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {
    this.events = new EventStore(db, now)
  }

  forPiece(pieceId: string): Post[] {
    return (this.db.prepare('SELECT * FROM posts WHERE piece_id = ? ORDER BY platform').all(pieceId) as PostRow[]).map(
      toPost,
    )
  }

  forStudio(studioId: string): Post[] {
    return (
      this.db
        .prepare('SELECT posts.* FROM posts JOIN pieces ON pieces.id = posts.piece_id WHERE pieces.studio_id = ?')
        .all(studioId) as PostRow[]
    ).map(toPost)
  }

  /**
   * The links a person pasted, by platform; an empty link takes a post back to "to post".
   * Returns how many of the piece's posts are live afterwards, and how many it has.
   */
  setLinks(pieceId: string, links: Record<string, string>, by: string): { live: number; total: number } {
    inTransaction(this.db, () => {
      for (const [platform, url] of Object.entries(links)) {
        const clean = url.trim()
        this.db
          .prepare('INSERT OR IGNORE INTO posts (id, piece_id, platform) VALUES (?, ?, ?)')
          .run(newId(), pieceId, platform)
        if (clean)
          this.db
            .prepare(
              "UPDATE posts SET url = ?, state = 'live', posted_at = COALESCE(posted_at, ?), posted_by = ? WHERE piece_id = ? AND platform = ?",
            )
            .run(clean, this.now(), by, pieceId, platform)
        else
          this.db
            .prepare(
              "UPDATE posts SET url = NULL, state = 'todo', posted_at = NULL, posted_by = NULL WHERE piece_id = ? AND platform = ?",
            )
            .run(pieceId, platform)
      }
      const live = Object.entries(links)
        .filter(([, u]) => u.trim())
        .map(([p]) => p)
      if (live.length > 0) this.events.add(pieceId, 'posted', by, '', { platforms: live })
    })
    const posts = this.forPiece(pieceId)
    return { live: posts.filter((p) => p.state === 'live').length, total: posts.length }
  }

  /** Marks a live post as removed by the platform (or failed), with why. It stays listed. */
  setState(postId: string, state: PostState, note: string): Post {
    this.db.prepare('UPDATE posts SET state = ?, note = ? WHERE id = ?').run(state, note || null, postId)
    const r = this.db.prepare('SELECT * FROM posts WHERE id = ?').get(postId) as PostRow | undefined
    if (!r) throw studioError(404, 'Unknown post')
    return toPost(r)
  }

  numbers(postIds: string[]): PostNumbers[] {
    if (postIds.length === 0) return []
    const marks = postIds.map(() => '?').join(', ')
    return (
      this.db
        .prepare(`SELECT * FROM post_numbers WHERE post_id IN (${marks}) ORDER BY hours`)
        .all(...postIds) as NumbersRow[]
    ).map(toNumbers)
  }

  /** Numbers read at `hours` after posting. Typed by hand they win: a later automatic read doesn't replace them. */
  setNumbers(postId: string, input: NumbersInput, source: string): void {
    if (input.views == null && input.follows == null && input.likes == null)
      throw studioError(400, 'Type at least one number')
    if (source !== 'manual') {
      const mine = this.db
        .prepare("SELECT 1 FROM post_numbers WHERE post_id = ? AND hours = ? AND source = 'manual'")
        .get(postId, input.hours)
      if (mine) return
    }
    this.db
      .prepare(
        `INSERT INTO post_numbers (post_id, hours, views, follows, likes, source, read_at) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (post_id, hours) DO UPDATE SET views = excluded.views, follows = excluded.follows,
           likes = excluded.likes, source = excluded.source, read_at = excluded.read_at`,
      )
      .run(postId, input.hours, input.views ?? null, input.follows ?? null, input.likes ?? null, source, this.now())
  }
}
