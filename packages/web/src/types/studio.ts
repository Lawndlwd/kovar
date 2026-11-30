// A studio as the API returns it (/ws/:ws/studio). Built on @kovar/db's types (type-only: nothing
// of the server is bundled), so a field the server renames or drops breaks the web app's
// typecheck instead of failing quietly at runtime. What the web leaves out (`studioId`,
// `position`…) the API may still send; the app just doesn't read it.

import type {
  AgentKey as DbAgentKey,
  Channel as DbChannel,
  PieceEvent as DbPieceEvent,
  PiecePage as DbPiecePage,
  Post as DbPost,
  PostNumbers as DbPostNumbers,
  PostState,
  Series as DbSeries,
  Sprint as DbSprint,
  SprintCount,
  Stage as DbStage,
  StudioFile as DbStudioFile,
  StudioFolder as DbStudioFolder,
  StudioRole,
} from '@kovar/db'

export type { ChannelInput, NumbersInput, SeriesInput, SprintInput, StageInput, StageKind, StudioRole } from '@kovar/db'

/** `Omit` that fails when a key is gone from `T`, so a field renamed on the server shows up here. */
type Without<T, K extends keyof T> = Omit<T, K>

/** A member's role, or an agent working with a key. */
export type AccessRole = StudioRole | 'agent' | 'reader'

export type Channel = Without<DbChannel, 'studioId' | 'position'>

export type Series = Without<DbSeries, 'studioId' | 'nextSeq' | 'position'>

export type Stage = Without<DbStage, 'studioId'>

export type Member = { userId: string; name: string; role: StudioRole; channels: string[]; handle: string }

export type StudioData = {
  studio: { id: string; name: string }
  channels: Channel[]
  series: Series[]
  stages: Stage[]
  members: Member[]
  /** Agents working in the studio with a key, each mentioned by its own handle. */
  agents: StudioAgent[]
  me: { userId: string; role: AccessRole; channels: string[] }
}

/** An agent with a key in the studio, as people see it: "@claude-code", "Claude Code · Mac". */
export type StudioAgent = { handle: string; name: string }

/** Where a piece in a review stage stands. */
type Approval = 'none' | 'waiting' | 'sent-back' | 'new-version'

export type PieceSummary = {
  id: string
  /** Series key + number: "BIX-12". */
  key: string
  title: string
  seriesId: string
  /** The series' format: video, image, carousel… */
  format: string
  channelId: string | null
  stageId: string
  number: number | null
  numberLabel: string | null
  approval: Approval
  posts: Array<{ platform: string; state: PostState; postedAt: number | null }>
  /** When it should be posted: "YYYY-MM-DD" or "YYYY-MM-DD HH:mm". */
  postAt: string | null
  sprintId: string | null
  dropped: boolean
  /** Its first video or image, shown on its card. */
  cover: { id: string; kind: 'video' | 'image' } | null
  /** Views and follows a day after posting, over its live posts. */
  views: number | null
  follows: number | null
  createdAt: number
  updatedAt: number
}

export type PiecePage = Without<DbPiecePage, 'pieceId' | 'position'>

export type PieceEvent = Without<DbPieceEvent, 'pieceId'>

export type Post = Without<DbPost, 'pieceId' | 'note'>

export type PostNumbers = Without<DbPostNumbers, 'readAt'>

export type PieceDetail = {
  piece: PieceSummary
  droppedReason: string | null
  createdBy: string
  pages: PiecePage[]
  events: PieceEvent[]
  posts: Post[]
  numbers: PostNumbers[]
  files: StudioFile[]
}

type InboxKind = 'approve' | 'new-version' | 'post' | 'mention' | 'sent-back' | 'comment' | 'access'

export type InboxItem = {
  id: string
  kind: InboxKind
  pieceId: string | null
  key: string | null
  title: string
  text: string
  at: number
  notificationId: string | null
}

export type StudioFolder = Without<DbStudioFolder, 'studioId'>

export type StudioFile = Without<DbStudioFile, 'studioId' | 'key' | 'state'>

export type LibraryData = {
  /** Where files are kept: the studio bucket, or this server's disk (no bucket set up). */
  storage: 's3' | 'disk'
  maxUpload: number
  folders: StudioFolder[]
  files: StudioFile[]
}

/** Where the browser sends a new file's bytes. */
export type UploadTarget = { url: string; method: 'PUT'; headers: Record<string, string> }

/** A sprint with the progress typed toward its target. */
export type Sprint = Without<DbSprint, 'studioId' | 'createdAt'> & { counts: Array<Without<SprintCount, 'sprintId'>> }

/** Someone who can sign in to kovar, to add to the studio. */
export type KovarUser = {
  id: string
  name: string
  email: string | null
  role: 'owner' | 'admin' | 'member'
  /** Their passkeys' names. */
  passkeys: string[]
  /** When they were last here (ms), or null if never. */
  lastSeen: number | null
}

/** A key an agent works with (the token itself is shown once, when it is made). */
export type AgentKey = Without<DbAgentKey, 'studioId'>

/** A post with its numbers, for the dashboard. */
export type PostStats = {
  postId: string
  piece: PieceSummary
  platform: string
  state: PostState
  url: string | null
  postedAt: number | null
  numbers: PostNumbers[]
}
