import type { FormInfo, PermissionRequest, SessionMessageInfo } from '@opencode/client'

/** One chat session as the panel shows it, live. */
export type ChatSessionState = {
  messages: SessionMessageInfo[]
  /** The AI is working on this session (answering, running tools). */
  running: boolean
  /** Questions waiting for the person: may a tool do something? */
  permissions: PermissionRequest[]
  /** Forms the AI asked to be filled in. */
  forms: FormInfo[]
  loading: boolean
  /** The last thing that went wrong talking to the AI server. */
  error: string | null
}

/** One of the person's own conversations, as kovar lists them. */
export type ChatSessionSummary = { id: string; title: string | null; updated: number }

/** What the person can do in a session. */
export type ChatActions = {
  send: (text: string) => Promise<void>
  stop: () => Promise<void>
  answerPermission: (id: string, decision: 'once' | 'always' | 'reject') => Promise<void>
  answerForm: (id: string, answer: Record<string, string | number | boolean | string[]>) => Promise<void>
  cancelForm: (id: string) => Promise<void>
}
