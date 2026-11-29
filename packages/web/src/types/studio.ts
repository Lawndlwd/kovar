// A studio as the API returns it (/ws/:ws/studio). Mirrors @kovar/db's studio types.

export type StudioRole = 'owner' | 'producer' | 'reviewer' | 'viewer'

/** A member's role, or an agent working with a key. */
export type AccessRole = StudioRole | 'agent'

export type StageKind = 'idea' | 'make' | 'post' | 'live'

export type Channel = {
  id: string
  name: string
  dir: 'ltr' | 'rtl'
  /** How a running number reads: "CASE #{n}". Null: no running number. */
  counter: string | null
  perDayMin: number | null
  perDayMax: number | null
  platforms: string[]
  nextNumber: number
  /** Context the team and the AI work from. */
  about: string
  audience: string
  language: string
  voice: string
  pillars: string[]
}

type TemplatePage = { name: string; body: string }

export type Series = {
  id: string
  key: string
  name: string
  format: string
  channelId: string | null
  pages: TemplatePage[]
}

export type Stage = {
  id: string
  name: string
  kind: StageKind
  review: boolean
  backTo: string | null
  numbers: boolean
  doneBy: string
  position: number
}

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

export type ChannelInput = {
  name: string
  dir?: 'ltr' | 'rtl'
  counter?: string | null
  perDayMin?: number | null
  perDayMax?: number | null
  platforms: string[]
  about?: string
  audience?: string
  language?: string
  voice?: string
  pillars?: string[]
}

export type SeriesInput = {
  key: string
  name: string
  format?: string
  channelId?: string | null
  pages?: TemplatePage[]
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

/** Where a piece in a review stage stands. */
type Approval = 'none' | 'waiting' | 'sent-back' | 'new-version'

type PostState = 'todo' | 'live' | 'failed' | 'gone'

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

export type PiecePage = {
  id: string
  name: string
  body: string
  version: number
  updatedBy: string | null
  updatedAt: number
}

type PieceEventKind =
  | 'created'
  | 'comment'
  | 'approved'
  | 'sent-back'
  | 'stage'
  | 'number'
  | 'posted'
  | 'dropped'
  | 'restored'

export type PieceEvent = {
  id: string
  kind: PieceEventKind
  userId: string
  text: string
  videoAt: number | null
  data: Record<string, unknown>
  createdAt: number
}

export type Post = {
  id: string
  platform: string
  url: string | null
  state: PostState
  postedAt: number | null
  postedBy: string | null
}

export type PostNumbers = {
  postId: string
  hours: number
  views: number | null
  follows: number | null
  likes: number | null
  /** 'manual' when a person typed them, else the tool an agent read them with (e.g. 'vidiq'). */
  source: string
}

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

export type StudioFolder = { id: string; name: string; createdAt: number }

export type StudioFile = {
  id: string
  folderId: string | null
  pieceId: string | null
  name: string
  mime: string
  size: number
  storage: 's3' | 'disk'
  uploadedBy: string
  createdAt: number
}

export type LibraryData = {
  /** Where files are kept: the studio bucket, or this server's disk (no bucket set up). */
  storage: 's3' | 'disk'
  maxUpload: number
  folders: StudioFolder[]
  files: StudioFile[]
}

/** Where the browser sends a new file's bytes. */
export type UploadTarget = { url: string; method: 'PUT'; headers: Record<string, string> }

export type Sprint = {
  id: string
  name: string
  /** First and last day, YYYY-MM-DD. */
  starts: string
  ends: string
  goal: string
  target: number | null
  targetLabel: string
  counts: Array<{ day: string; value: number; by: string }>
}

export type SprintInput = {
  name: string
  starts: string
  ends: string
  goal?: string
  target?: number | null
  targetLabel?: string
}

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
export type AgentKey = {
  id: string
  name: string
  handle: string
  createdBy: string
  createdAt: number
  lastUsedAt: number | null
}

export type NumbersInput = { hours: number; views?: number | null; likes?: number | null; follows?: number | null }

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
