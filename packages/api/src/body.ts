import { MEMORY_TYPES } from '@kovar/jobs'
import { z } from 'zod'

import { LIBRARY_KINDS } from './opencode-library.js'

// Request bodies, validated where they enter the API. A failed parse throws a ZodError, which the
// error handler (middleware/error-handler.ts) answers with 400 and the issues. Deeper rules (cron syntax, column ids,
// dates…) stay in @kovar/jobs, next to the files they describe.

const text = z.string()
const trimmed = z.string().trim()

export const WorkspaceBody = z.object({ name: trimmed })

export const JobPatchBody = z.object({ enabled: z.boolean().optional(), at: text.optional() })

export const MemoryPatchBody = z.object({
  title: text.optional(),
  type: z.enum(MEMORY_TYPES).nullable().optional(),
  description: text.nullable().optional(),
  pinned: z.boolean().optional(),
  body: text.optional(),
})
export const MemoryBody = MemoryPatchBody.extend({ title: trimmed.min(1, 'A memory needs a title') })

export const LibraryItemBody = z.object({
  kind: z.enum(LIBRARY_KINDS, { message: 'kind must be agent, command or skill' }),
  name: text,
  description: text.optional(),
})

// ── auth ──

const b64url = z
  .string()
  .regex(/^[\w-]+$/)
  .max(8192)

/** A passkey's answer to "create a credential" (navigator.credentials.create, as JSON). */
export const RegistrationBody = z.object({
  response: z.object({
    id: b64url,
    rawId: b64url,
    type: z.literal('public-key'),
    response: z.object({
      clientDataJSON: b64url,
      attestationObject: b64url,
      /** Hints for later sign-ins; values this server doesn't know are dropped, not refused. */
      transports: z.array(z.string().max(20)).max(10).optional(),
    }),
  }),
  name: z.string().trim().max(60).default(''),
})

/** A passkey's answer to "sign this challenge" (navigator.credentials.get, as JSON). */
export const AuthenticationBody = z.object({
  response: z.object({
    id: b64url,
    rawId: b64url,
    type: z.literal('public-key'),
    response: z.object({ clientDataJSON: b64url, authenticatorData: b64url, signature: b64url }),
  }),
})

/** The setup code (printed in the server log) or a recovery code. */
export const CodeBody = z.object({ code: z.string().trim().min(1).max(64) })

// Studios: settings, pieces, pages, review, posts.
const id = text.min(1).max(64)
const stageKind = z.enum(['idea', 'make', 'post', 'live'])
export const StudioBody = z.object({ name: trimmed.min(1).max(60) })
export const ChannelBody = z.object({
  name: trimmed.min(1).max(40),
  dir: z.enum(['ltr', 'rtl']).optional(),
  counter: trimmed
    .max(24)
    .refine((c) => c === '' || c.includes('{n}'), 'The running number needs {n} where the number goes, e.g. CASE #{n}')
    .nullable()
    .optional(),
  perDayMin: z.number().int().min(0).max(50).nullable().optional(),
  perDayMax: z.number().int().min(0).max(50).nullable().optional(),
  platforms: z.array(trimmed.toLowerCase().regex(/^[a-z0-9-]{1,20}$/)).min(1, 'Pick at least one platform'),
  // Its context, for the team and the AI.
  about: trimmed.max(2000).optional(),
  audience: trimmed.max(500).optional(),
  language: trimmed.max(40).optional(),
  voice: trimmed.max(500).optional(),
  pillars: z.array(trimmed.min(1).max(60)).max(8).optional(),
})
export const SeriesBody = z.object({
  key: trimmed.toUpperCase().regex(/^[A-Z][A-Z0-9]{0,7}$/, 'A key is 1–8 letters or digits, starting with a letter'),
  name: trimmed.min(1).max(40),
  format: trimmed.max(30).optional(),
  channelId: id.nullable().optional(),
  pages: z
    .array(z.object({ name: trimmed.min(1).max(40), body: text.max(200_000) }))
    .max(12)
    .optional(),
  fields: z
    .array(z.object({ id, name: trimmed.min(1).max(40), type: z.enum(['text', 'link', 'number']) }))
    .max(20)
    .optional(),
})
export const StagesBody = z
  .array(
    z.object({
      id: id.optional(),
      name: trimmed.min(1).max(30),
      kind: stageKind,
      review: z.boolean().optional(),
      backTo: id.nullable().optional(),
      numbers: z.boolean().optional(),
      doneBy: trimmed.max(40).optional(),
    }),
  )
  .min(2)
  .max(15)
export const PieceCreateBody = z.object({
  seriesId: id,
  title: trimmed.min(1, 'A piece needs a title').max(140),
  description: text.max(200_000).optional(),
  channelId: id.nullable().optional(),
  /** The stage it starts in; default the Idea stage. */
  stageId: id.optional(),
  /** The sprint it counts toward. */
  sprintId: id.nullable().optional(),
})
export const PiecePatchBody = z.object({
  title: trimmed.min(1).max(140).optional(),
  channelId: id.nullable().optional(),
  postAt: text.max(40).nullable().optional(),
  sprintId: id.nullable().optional(),
  fields: z.record(text, text.max(2000)).optional(),
})
export const StageMoveBody = z.object({ stageId: id })
export const SendBackBody = z.object({ note: trimmed.min(1, 'Say what to change').max(4000), stageId: id.optional() })
export const DropBody = z.object({ reason: trimmed.max(300).default('') })
export const PageCreateBody = z.object({ name: trimmed.min(1).max(40) })
export const PageSaveBody = z.object({ body: text.max(1_000_000), baseVersion: z.number().int().min(1) })
export const CommentBody = z.object({
  text: trimmed.min(1, 'A comment needs some text').max(4000),
  videoAt: z.number().min(0).optional(),
})
export const LinksBody = z.object({ links: z.record(text, text.max(500)) })
export const NumbersBody = z.object({
  hours: z.number().int().min(1).max(8760),
  views: z.number().int().min(0).nullable().optional(),
  follows: z.number().int().min(0).nullable().optional(),
  likes: z.number().int().min(0).nullable().optional(),
  /** The tool an agent read them with ("vidiq", "youtube-studio"…); a person's are always "manual". */
  source: z
    .string()
    .trim()
    .regex(/^[\w .-]{1,40}$/, 'source: a tool name, up to 40 letters, digits, spaces, dots or dashes')
    .refine((s) => s !== 'manual', 'source: "manual" is for numbers people type')
    .optional(),
})
/** A new invite: their kovar role and, for a member, the studio (workspace) they join and their role in it. */
export const InviteBody = z.object({
  role: z.enum(['admin', 'member']).default('member'),
  workspace: z.string().trim().min(1).max(200).optional(),
  studioRole: z.enum(['owner', 'producer', 'reviewer', 'viewer']).default('producer'),
  /** Limits them to these studio channels; empty: every channel. */
  channels: z.array(id).max(50).default([]),
  /** Who it's for: with an address it's emailed (Settings › Mail), else the link is shared by hand. */
  email: z.email().max(200).optional(),
  name: z.string().trim().max(60).optional(),
  /** A personal line in the email. */
  note: z.string().trim().max(1000).optional(),
})
export const MemberBody = z.object({
  role: z.enum(['owner', 'producer', 'reviewer', 'viewer']),
  /** Limits the member to these channels; empty: every channel. */
  channels: z.array(id).max(50).default([]),
})
export const AgentKeyBody = z.object({
  name: trimmed.min(1).max(60),
  handle: trimmed.toLowerCase().regex(/^[a-z0-9][a-z0-9-]{0,31}$/, 'A handle is lowercase letters, digits and dashes'),
})

// Studio Library and sprints.
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'A day is YYYY-MM-DD')
export const FileCreateBody = z.object({
  name: trimmed.min(1).max(200),
  mime: text.max(120).default(''),
  size: z.number().int().min(0),
  folderId: id.nullable().optional(),
  pieceId: id.nullable().optional(),
})
export const FilePatchBody = z.object({
  name: trimmed.min(1).max(200).optional(),
  folderId: id.nullable().optional(),
  pieceId: id.nullable().optional(),
})
export const LibraryFolderBody = z.object({ name: trimmed.min(1).max(60) })
export const SprintBody = z.object({
  name: trimmed.min(1).max(80),
  starts: day,
  ends: day,
  goal: text.max(2000).optional(),
  target: z.number().int().min(1).nullable().optional(),
  targetLabel: trimmed.max(40).optional(),
})
export const SprintCountBody = z.object({ value: z.number().int().min(0).nullable() })
export const SprintMoveBody = z.object({ to: id.nullable(), pieceIds: z.array(id).min(1).max(500) })

// A studio's contacts and the emails it sends them (studio/outreach-routes.ts).
const contactFields = {
  name: trimmed.max(200).optional(),
  company: trimmed.max(200).optional(),
  tags: z.array(trimmed.max(60)).max(30).optional(),
  note: trimmed.max(2000).optional(),
}
export const ContactBody = z.object({ email: trimmed.max(254), ...contactFields })
export const ContactPatchBody = z.object(contactFields)
export const ContactImportBody = z.object({ contacts: z.array(ContactBody).min(1).max(5000) })
export const EmailTemplateBody = z.object({
  name: trimmed.min(1).max(120),
  subject: trimmed.min(1).max(300),
  body: trimmed.min(1).max(20_000),
})
export const EmailPreviewBody = z.object({
  subject: text.max(300),
  body: text.max(20_000),
  link: text.max(2000).optional(),
})
export const EmailDraftBody = z.object({
  brief: trimmed.min(1).max(2000),
  /** The language to write in, unless the brief says otherwise (the asker's own). */
  language: trimmed.max(40).optional(),
  /** The template as it is now, to improve rather than start over. */
  subject: text.max(300).optional(),
  body: text.max(20_000).optional(),
})
export const EmailSendBody = z.object({
  templateId: trimmed.min(1),
  contactIds: z.array(trimmed.min(1)).min(1).max(500),
  link: z.url().max(2000).optional(),
})

// Agents a member signs in (`kovar login`).

/** An agent asks to sign in: what it says it is ("Claude Code · MacBook"). */
export const DeviceStartBody = z.object({ client: trimmed.max(60).default('Agent') })

/** An agent asks whether its member approved it. */
export const DevicePollBody = z.object({ deviceCode: z.string().min(1).max(200) })

/** The member approves an agent: its name, where it works, what it may do, for how long. */
export const DeviceApproveBody = z.object({
  name: trimmed.min(1, 'Give the agent a name').max(60),
  studioId: z.string().min(1).nullable(),
  access: z.enum(['agent', 'member', 'read']),
  ai: z.boolean().default(false),
  days: z.union([z.literal(1), z.literal(7), z.literal(30), z.literal(90)]),
})
