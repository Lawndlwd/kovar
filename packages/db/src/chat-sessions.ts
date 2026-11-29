/* oxlint-disable typescript/no-unsafe-type-assertion -- node:sqlite returns unknown from .get()/.all(); row types are guaranteed by our schema */
import type { DatabaseSync } from 'node:sqlite'

/** Who each AI chat session belongs to: its conversations are that person's alone. */
export const CHAT_SESSIONS_SCHEMA = `
CREATE TABLE chat_sessions (
  session_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_chat_sessions_user ON chat_sessions(user_id, workspace);
`

type Row = { session_id: string; user_id: string; workspace: string; created_at: number }

/**
 * The AI's chat sessions and their owners. A session kovar opened for someone (their chat, their
 * voice's background agents) is theirs; one with no owner (a scheduled job's run) belongs to the
 * workspace.
 */
export class ChatSessionStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  /** Records that `userId` opened this session in `workspace`. */
  claim(sessionId: string, userId: string, workspace: string): void {
    this.db
      .prepare('INSERT OR IGNORE INTO chat_sessions (session_id, user_id, workspace, created_at) VALUES (?, ?, ?, ?)')
      .run(sessionId, userId, workspace, this.now())
  }

  /** The person a session belongs to, or undefined for a workspace's own (a job's run). */
  ownerOf(sessionId: string): string | undefined {
    const row = this.db.prepare('SELECT * FROM chat_sessions WHERE session_id = ?').get(sessionId) as Row | undefined
    return row?.user_id
  }

  /** A person's sessions in a workspace, newest first. */
  listFor(userId: string, workspace: string): string[] {
    return (
      this.db
        .prepare('SELECT * FROM chat_sessions WHERE user_id = ? AND workspace = ? ORDER BY created_at DESC')
        .all(userId, workspace) as Row[]
    ).map((r) => r.session_id)
  }

  /** Forgets a session opencode no longer has. */
  forget(sessionId: string): void {
    this.db.prepare('DELETE FROM chat_sessions WHERE session_id = ?').run(sessionId)
  }
}
