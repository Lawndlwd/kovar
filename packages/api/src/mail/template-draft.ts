// "Write with AI" for a studio's email templates: kovar's AI drafts a subject and a body from what the
// person describes, using only the placeholders a contact email fills in. The person reads, edits and
// saves it; nothing is sent by the AI.
import type { OpencodeClient } from '@kovar/jobs'
import { z } from 'zod'

import { askOnceWithFallback, type OnceClient } from '../helpers/ai-once.js'

/** The placeholders an email to a contact fills in (mail/outbox.ts contactVars). */
const CONTACT_PLACEHOLDERS = ['name', 'first_name', 'company', 'email', 'org', 'sender', 'link'] as const

export type Draft = { subject: string; body: string }

/** What the AI is asked. */
export function draftPrompt(
  brief: string,
  opts: { language?: string | undefined; current?: Draft | undefined },
): string {
  return [
    'Write an email template for a small content studio to send to people outside it (guests, sponsors, clients).',
    '',
    `What it is for: ${brief}`,
    ...(opts.current?.body.trim()
      ? ['', 'Improve this draft instead of starting over:', `Subject: ${opts.current.subject}`, opts.current.body]
      : []),
    '',
    `Write it in ${opts.language || 'English'}, unless what it is for asks for another language.`,
    `You may use these placeholders, written exactly like this: ${CONTACT_PLACEHOLDERS.map((p) => `{{${p}}}`).join(', ')}.`,
    '{{first_name}} is their first name, {{org}} the studio, {{sender}} who sends it; {{link}} alone on its own line becomes a button (use it only when a link is needed).',
    'Plain text: no markdown, no HTML. Blank lines between paragraphs. Short, warm and clear. Do not add an unsubscribe line or a signature block: kovar adds the footer.',
    'Answer with only a JSON object, nothing before or after it: {"subject": "...", "body": "..."}',
  ].join('\n')
}

const DraftSchema = z.object({ subject: z.string().trim().min(1).max(300), body: z.string().trim().min(1).max(20_000) })

/** The draft in the AI's answer (its JSON object, even with words or a code fence around it). */
export function parseDraft(answer: string): Draft {
  const start = answer.indexOf('{')
  const end = answer.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('The AI did not answer with a draft')
  let json: unknown
  try {
    json = JSON.parse(answer.slice(start, end + 1))
  } catch {
    throw new Error('The AI did not answer with a draft')
  }
  const draft = DraftSchema.safeParse(json)
  if (!draft.success) throw new Error('The AI did not answer with a draft')
  return draft.data
}

export type TemplateDrafter = (
  dir: string,
  brief: string,
  opts: { language?: string | undefined; current?: Draft | undefined; asker: string; workspace: string },
) => Promise<Draft>

/**
 * Drafts with the "writer" agent (no tools: it only writes), or `fallbackAgent` when opencode doesn't
 * know it yet. The run's session is the asker's while it runs, and deleted after (a draft isn't a conversation).
 */
export function createTemplateDrafter(
  client: OnceClient & Pick<OpencodeClient, 'deleteSession'>,
  opts: {
    agent?: string
    fallbackAgent?: string | undefined
    model?: string | undefined
    timeoutMs?: number
    pollMs?: number
    claim?: (sessionId: string, owner: string, workspace: string) => void
    forget?: (sessionId: string) => void
  } = {},
): TemplateDrafter {
  return async (dir, brief, o) => {
    const sessions: string[] = []
    try {
      const answer = await askOnceWithFallback(
        client,
        {
          dir,
          title: `[email] draft: ${brief.slice(0, 60)}`,
          prompt: draftPrompt(brief, o),
          agent: opts.agent ?? 'writer',
          model: opts.model,
          timeoutMs: opts.timeoutMs ?? 90_000,
          pollMs: opts.pollMs ?? 1500,
          what: 'The draft',
          onSession: (id) => {
            sessions.push(id)
            opts.claim?.(id, o.asker, o.workspace)
          },
        },
        opts.fallbackAgent,
      )
      return parseDraft(answer)
    } finally {
      for (const id of sessions) {
        await client.deleteSession(id).catch(() => {})
        opts.forget?.(id)
      }
    }
  }
}
