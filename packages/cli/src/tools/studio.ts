import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'

import { httpError } from '../errors.js'
import type { Method } from '../remote.js'
import { type StudioTransport, studioCall, studioUpload } from '../studio-client.js'
import { workspaceArg } from './args.js'
import { safe } from './format.js'

// A studio (videos, images, carousels, audio, text being made for social accounts) for agents: read
// it, write pieces and their pages, comment, upload files, and record the numbers read with an analytics tool.
// Approving, posting and settings are for people; kovar never posts anything anywhere.

// What these tools read from kovar's answers (other fields are passed through untouched).
const Summary = z.looseObject({
  id: z.string(),
  key: z.string(),
  title: z.string(),
  stageId: z.string(),
  channelId: z.string().nullable(),
  dropped: z.boolean(),
})
const Named = z.looseObject({ id: z.string(), name: z.string() })
const Config = z.looseObject({
  stages: z.array(Named),
  series: z.array(z.looseObject({ id: z.string(), key: z.string() })),
  channels: z.array(Named),
})
const Page = z.looseObject({ id: z.string(), name: z.string(), body: z.string(), version: z.number() })
const Detail = z.looseObject({ pages: z.array(Page) })

const pieceArg = z.string().describe('The piece: its key (e.g. "VID-12") or its id.')

const byName = <T extends { id: string; name: string }>(items: T[], name: string, what: string) => {
  const hit = items.find((x) => x.id === name || x.name.toLowerCase() === name.trim().toLowerCase())
  if (!hit) throw httpError(404, `No ${what} "${name}" (there is: ${items.map((x) => x.name).join(', ')})`)
  return hit
}

/** The studio tools, reaching kovar through `studio` (asked on each call: a sign-in may come later). */
export function registerStudioTools(server: McpServer, studio: () => StudioTransport): void {
  const call = (method: Method, ws: string, route: string, body?: unknown) =>
    studioCall(studio(), method, ws, route, body)

  const piecesOf = async (ws: string) => z.array(Summary).parse(await call('GET', ws, '/pieces'))

  /** The piece behind a key ("VID-12") or an id. */
  async function pieceId(ws: string, ref: string): Promise<string> {
    const all = await piecesOf(ws)
    const hit = all.find((p) => p.id === ref || p.key.toLowerCase() === ref.trim().toLowerCase())
    if (!hit) throw httpError(404, `No piece "${ref}" in this studio`)
    return hit.id
  }

  const config = async (ws: string) => Config.parse(await call('GET', ws, '/'))

  server.registerTool(
    'studio_overview',
    {
      description:
        "A studio's setup and where its pieces stand: channels with their context (what each is about, audience, language, voice, pillars; read it before suggesting or writing anything), platforms and running numbers, series (kinds of piece and their keys), the pipeline's stages, and how many pieces are in each.",
      inputSchema: { workspace: workspaceArg },
    },
    safe(async ({ workspace }) => {
      const c = await config(workspace)
      const pieces = await piecesOf(workspace)
      const stages = c.stages.map((s) =>
        Object.assign(s, { pieces: pieces.filter((p) => !p.dropped && p.stageId === s.id).length }),
      )
      return Object.assign(c, { stages })
    }),
  )

  server.registerTool(
    'studio_pieces',
    {
      description: 'List the pieces of a studio, optionally in one stage, one channel, or matching words in the title.',
      inputSchema: {
        workspace: workspaceArg,
        stage: z.string().optional().describe('Stage name, e.g. "Script".'),
        channel: z.string().optional().describe('Channel name.'),
        search: z.string().optional(),
      },
    },
    safe(async ({ workspace, stage, channel, search }) => {
      const c = await config(workspace)
      const stageId = stage ? byName(c.stages, stage, 'stage').id : undefined
      const channelId = channel ? byName(c.channels, channel, 'channel').id : undefined
      const words = search?.toLowerCase().split(/\s+/).filter(Boolean) ?? []
      return (await piecesOf(workspace)).filter(
        (p) =>
          !p.dropped &&
          (!stageId || p.stageId === stageId) &&
          (!channelId || p.channelId === channelId) &&
          words.every((w) => p.title.toLowerCase().includes(w)),
      )
    }),
  )

  server.registerTool(
    'studio_piece',
    {
      description:
        'One piece in full: its pages (brief, script…) with their text, comments and activity, posts and numbers, files.',
      inputSchema: { workspace: workspaceArg, piece: pieceArg },
    },
    safe(async ({ workspace, piece }) => call('GET', workspace, `/pieces/${await pieceId(workspace, piece)}`)),
  )

  server.registerTool(
    'studio_create_piece',
    {
      description:
        "Create a piece (an idea) in a series. It starts in the first stage with the series' template pages; the description goes on top of its first page. @name in it tells that person.",
      inputSchema: {
        workspace: workspaceArg,
        series: z.string().describe('Series key, e.g. "VID".'),
        title: z.string(),
        description: z.string().optional().describe('Markdown.'),
      },
    },
    safe(async ({ workspace, series, title, description }) => {
      const c = await config(workspace)
      const s = c.series.find((x) => x.key.toLowerCase() === series.trim().toLowerCase())
      if (!s) throw httpError(404, `No series "${series}" (there is: ${c.series.map((x) => x.key).join(', ')})`)
      return call('POST', workspace, '/pieces', {
        seriesId: s.id,
        title,
        ...(description ? { description } : {}),
      })
    }),
  )

  server.registerTool(
    'studio_write_page',
    {
      description:
        "Write one of a piece's pages (markdown; the page is created if missing). mode 'append' adds to the end, 'replace' rewrites it: read it first with studio_piece and keep what people wrote unless asked. @name tells that person.",
      inputSchema: {
        workspace: workspaceArg,
        piece: pieceArg,
        page: z.string().describe('Page name, e.g. "Script".'),
        text: z.string(),
        mode: z.enum(['append', 'replace']).default('append'),
      },
    },
    safe(async ({ workspace, piece, page, text, mode }) => {
      const id = await pieceId(workspace, piece)
      const detail = Detail.parse(await call('GET', workspace, `/pieces/${id}`))
      const found = detail.pages.find((p) => p.name.toLowerCase() === page.trim().toLowerCase())
      const target = found ?? Page.parse(await call('POST', workspace, `/pieces/${id}/pages`, { name: page }))
      const body = mode === 'append' && target.body.trim() ? `${target.body.replace(/\s+$/, '')}\n\n${text}\n` : text
      return call('PUT', workspace, `/pieces/${id}/pages/${target.id}`, { body, baseVersion: target.version })
    }),
  )

  server.registerTool(
    'studio_comment',
    {
      description: 'Comment on a piece (answer a mention, say what you did). @name tells that person.',
      inputSchema: { workspace: workspaceArg, piece: pieceArg, text: z.string() },
    },
    safe(async ({ workspace, piece, text }) =>
      call('POST', workspace, `/pieces/${await pieceId(workspace, piece)}/comments`, { text }),
    ),
  )

  server.registerTool(
    'studio_move',
    {
      description:
        'Move a piece to another stage (e.g. to "Final check" when the cut is ready). A review stage then waits for a person: you cannot approve.',
      inputSchema: { workspace: workspaceArg, piece: pieceArg, stage: z.string() },
    },
    safe(async ({ workspace, piece, stage }) => {
      const s = byName((await config(workspace)).stages, stage, 'stage')
      return call('POST', workspace, `/pieces/${await pieceId(workspace, piece)}/move`, { stageId: s.id })
    }),
  )

  server.registerTool(
    'studio_upload',
    {
      description:
        "Put a file from this computer (a cut, a cover, music) in the studio's Library, on a piece when given. Videos go to the studio bucket.",
      inputSchema: {
        workspace: workspaceArg,
        file: z.string().describe('Absolute path of the file.'),
        piece: pieceArg.optional(),
      },
    },
    safe(async ({ workspace, file, piece }) =>
      studioUpload(studio(), workspace, file, piece ? await pieceId(workspace, piece) : undefined),
    ),
  )

  server.registerTool(
    'studio_inbox',
    {
      description:
        'What waits for you in a studio: pieces to review or post (by role), mentions and other notes. Pass done to see what was cleared in the last 30 days.',
      inputSchema: { workspace: workspaceArg, done: z.boolean().optional() },
    },
    safe(async ({ workspace, done }) => call('GET', workspace, done ? '/inbox?done=1' : '/inbox')),
  )

  server.registerTool(
    'studio_sprints',
    {
      description: "A studio's sprints: what the team aims to make by when, and how far it got.",
      inputSchema: { workspace: workspaceArg },
    },
    safe(async ({ workspace }) => call('GET', workspace, '/sprints')),
  )

  server.registerTool(
    'studio_files',
    {
      description:
        "The studio's Library: its files (cuts, covers, music…) and folders, with the pieces they belong to.",
      inputSchema: { workspace: workspaceArg },
    },
    safe(async ({ workspace }) => call('GET', workspace, '/files')),
  )

  server.registerTool(
    'studio_mentions',
    {
      description:
        "What people asked you: the pages and comments that mention you (@ai, or your key's handle) and that you have not answered yet (answer with studio_comment or by writing the page).",
      inputSchema: { workspace: workspaceArg },
    },
    safe(async ({ workspace }) => call('GET', workspace, '/mentions')),
  )

  server.registerTool(
    'studio_numbers_due',
    {
      description:
        "Live posts whose numbers are due (at the studio's checkpoints, in hours after posting), with their links. Read each with an analytics tool you have (read-only tools only) and record it with studio_record_numbers.",
      inputSchema: { workspace: workspaceArg },
    },
    safe(async ({ workspace }) => call('GET', workspace, '/numbers/due')),
  )

  server.registerTool(
    'studio_record_numbers',
    {
      description:
        "Record a post's numbers at a checkpoint, as read with an analytics tool. Numbers a person typed are kept over yours.",
      inputSchema: {
        workspace: workspaceArg,
        piece: pieceArg,
        postId: z.string().describe('From studio_numbers_due or studio_piece.'),
        hours: z.number().int().describe('Hours after posting: the checkpoint from studio_numbers_due.'),
        views: z.number().int().min(0).optional(),
        likes: z.number().int().min(0).optional(),
        follows: z.number().int().min(0).optional().describe('Followers the post brought, when known.'),
        source: z.string().optional().describe('The tool you read them with, e.g. "vidiq" (shown beside the numbers).'),
      },
    },
    safe(async ({ workspace, piece, postId, hours, views, likes, follows, source }) =>
      call(
        'POST',
        workspace,
        `/pieces/${await pieceId(workspace, piece)}/posts/${encodeURIComponent(postId)}/numbers`,
        {
          hours,
          ...(source ? { source } : {}),
          ...(views === undefined ? {} : { views }),
          ...(likes === undefined ? {} : { likes }),
          ...(follows === undefined ? {} : { follows }),
        },
      ),
    ),
  )
}
