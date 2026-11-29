// What the voice reads in kovar, as the person on the call: their studio (only what their role and
// channels let them see), their inbox, their memory, and the pages it can open for them. Writing goes
// through a background agent (agents.ts), which uses the studio's own routes.
import type { DatabaseSync } from 'node:sqlite'

import { NotificationStore, PageStore, type Piece, PieceStore, type Role, StudioStore } from '@kovar/db'
import { globalMemoryDir, readMemory, saveMemory, workspaceMemoryDir } from '@kovar/jobs'
import { z } from 'zod'

import { can, seesChannel, studioRole } from '../studio/access.js'
import type { VoiceTool } from './tool.js'

export type Caller = { id: string; name: string; role: Role }
export type Where = { workspace: string; dir: string; root: string }

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}\n…(${s.length - n} more characters)` : s)

/** The pages the voice may open, as paths under the workspace ("piece" is one piece's own page). */
const PAGE_NAMES = [
  'piece',
  'pieces',
  'inbox',
  'dashboard',
  'calendar',
  'sprints',
  'library',
  'memory',
  'jobs',
] as const
const PAGES: Record<Exclude<(typeof PAGE_NAMES)[number], 'piece'>, string> = {
  pieces: 'studio/pieces',
  inbox: 'studio/inbox',
  dashboard: 'studio/dashboard',
  calendar: 'studio/calendar',
  sprints: 'studio/sprints',
  library: 'studio/library',
  memory: 'memory',
  jobs: 'jobs',
}
const OpenArgs = z.object({ page: z.enum(PAGE_NAMES), piece: z.string().max(200).optional() })

export function studioTools(db: DatabaseSync, who: Caller, where: Where, open: (path: string) => void): VoiceTool[] {
  const studios = new StudioStore(db)
  const pieces = new PieceStore(db)
  const pages = new PageStore(db)
  const notes = new NotificationStore(db)

  /** The studio and what this caller sees in it; throws a plain sentence when they can't. */
  const access = () => {
    const config = studios.config(where.workspace)
    if (!config) throw new Error("This workspace isn't a studio yet.")
    const member = studios.member(where.workspace, who.id)
    const role = studioRole(who.role, member)
    if (!role || !can(role, 'read')) throw new Error("They aren't a member of this studio.")
    const channels = role === 'owner' ? [] : (member?.channels ?? [])
    const visible = pieces.list(where.workspace).filter((p) => !p.droppedAt && seesChannel(channels, p.channelId))
    const keyOf = (p: Piece) => `${config.series.find((s) => s.id === p.seriesId)?.key ?? '?'}-${p.seq}`
    const stageOf = (p: Piece) => config.stages.find((s) => s.id === p.stageId)
    return { config, visible, keyOf, stageOf }
  }
  const findPiece = (ref: string) => {
    const a = access()
    const r = ref.trim().toLowerCase()
    const p =
      a.visible.find((x) => a.keyOf(x).toLowerCase() === r) ??
      a.visible.find((x) => x.title.toLowerCase() === r) ??
      a.visible.find((x) => x.title.toLowerCase().includes(r))
    if (!p) throw new Error(`No piece matches "${ref}".`)
    return { ...a, piece: p }
  }

  const memDir = (scope: 'global' | 'workspace') =>
    scope === 'global' ? globalMemoryDir(where.root) : workspaceMemoryDir(where.dir)

  return [
    {
      name: 'studio_overview',
      description:
        'The studio at a glance: how many pieces are at each stage, what waits for a review, and what in their inbox waits for them. Use it for "what\'s waiting on me", "where are we".',
      parameters: z.object({}),
      async execute() {
        const { config, visible, keyOf, stageOf } = access()
        const stages = config.stages.map((s) => `${s.name}: ${visible.filter((p) => p.stageId === s.id).length}`)
        const review = visible.filter((p) => stageOf(p)?.review)
        const inbox = notes.open(who.id, where.workspace)
        return [
          `Studio "${config.studio.name}". Stages: ${stages.join(', ')}.`,
          review.length
            ? `Waiting for a review (${review.length}): ${review
                .slice(0, 12)
                .map((p) => `${keyOf(p)} "${p.title}" in ${stageOf(p)?.name ?? '?'}`)
                .join('; ')}.`
            : 'Nothing waits for a review.',
          inbox.length
            ? `Inbox (${inbox.length}): ${inbox
                .slice(0, 6)
                .map((n) => n.text)
                .join(' | ')}`
            : 'Their inbox is empty.',
        ].join('\n')
      },
    },
    {
      name: 'find_pieces',
      description:
        'Find pieces by words in their title or key, and/or by stage name. Returns up to 15: key, title, stage, channel.',
      parameters: z.object({ query: z.string().max(200).optional(), stage: z.string().max(60).optional() }),
      async execute(args) {
        const { query, stage } = z.object({ query: z.string().optional(), stage: z.string().optional() }).parse(args)
        const { config, visible, keyOf, stageOf } = access()
        const q = query?.trim().toLowerCase()
        const st = stage?.trim().toLowerCase()
        const found = visible.filter(
          (p) =>
            (!q || p.title.toLowerCase().includes(q) || keyOf(p).toLowerCase().includes(q)) &&
            (!st || (stageOf(p)?.name.toLowerCase() ?? '').includes(st)),
        )
        if (!found.length) return 'No pieces match.'
        const channel = (id: string | null) => config.channels.find((c) => c.id === id)?.name ?? 'no channel'
        return `${found.length} found${found.length > 15 ? ', first 15' : ''}:\n${found
          .slice(0, 15)
          .map((p) => `${keyOf(p)} "${p.title}" · ${stageOf(p)?.name ?? '?'} · ${channel(p.channelId)}`)
          .join('\n')}`
      },
    },
    {
      name: 'read_piece',
      description:
        'Read one piece: its stage and the text of one of its pages (the Brief unless they name another, like Script or Hooks). piece: its key (BIX-7) or title.',
      parameters: z.object({ piece: z.string().min(1).max(200), page: z.string().max(60).optional() }),
      async execute(args) {
        const { piece: ref, page } = z.object({ piece: z.string(), page: z.string().optional() }).parse(args)
        const { piece, keyOf, stageOf } = findPiece(ref)
        const all = pages.forPiece(piece.id)
        const want = (page ?? 'Brief').trim().toLowerCase()
        const pg = all.find((x) => x.name.toLowerCase() === want) ?? all[0]
        return [
          `${keyOf(piece)} "${piece.title}", stage ${stageOf(piece)?.name ?? '?'}. Pages: ${all.map((x) => x.name).join(', ') || 'none'}.`,
          pg ? `${pg.name}:\n${clip(pg.body.trim() || '(empty)', 3500)}` : '',
        ].join('\n')
      },
    },
    {
      name: 'open_page',
      description:
        'Show a page of kovar on their screen: pieces (the board), piece (one piece; give its key or title), inbox, dashboard, calendar, sprints, library, memory, jobs.',
      parameters: OpenArgs,
      async execute(args) {
        const { page, piece: ref } = OpenArgs.parse(args)
        if (page === 'piece') {
          if (!ref) throw new Error('Which piece? Give its key or title.')
          const { piece, keyOf } = findPiece(ref)
          open(`studio/pieces/${encodeURIComponent(piece.id)}`)
          return `Opened ${keyOf(piece)} "${piece.title}".`
        }
        open(PAGES[page])
        return `Opened ${page}.`
      },
    },
    {
      name: 'memory_read',
      description: 'Read one memory in full, by its title (the memory index is in your instructions).',
      parameters: z.object({ title: z.string().min(1).max(200), scope: z.enum(['workspace', 'global']).optional() }),
      async execute(args) {
        const { title, scope } = z
          .object({ title: z.string(), scope: z.enum(['workspace', 'global']).optional() })
          .parse(args)
        for (const s of scope ? [scope] : (['workspace', 'global'] as const)) {
          const m = await readMemory(memDir(s), title, s).catch(() => null)
          if (m) return `${m.title}:\n${clip(m.body, 4000)}`
        }
        throw new Error(`No memory called "${title}".`)
      },
    },
    {
      name: 'memory_save',
      description:
        'Save something durable you learned (a preference, a correction, a decision): creates the memory or updates the one with the same title. scope workspace = only this workspace; global = everywhere.',
      parameters: z.object({
        title: z.string().min(1).max(120),
        body: z.string().min(1).max(4000),
        scope: z.enum(['workspace', 'global']),
      }),
      async execute(args) {
        const { title, body, scope } = z
          .object({ title: z.string(), body: z.string(), scope: z.enum(['workspace', 'global']) })
          .parse(args)
        const { created } = await saveMemory(memDir(scope), scope, { title, body })
        return created ? `Saved "${title}".` : `Updated "${title}".`
      },
    },
  ]
}
