// The studio's domain, as the stores return it (camelCase, JSON columns parsed).

export type StudioRole = 'owner' | 'producer' | 'reviewer' | 'viewer'

/** What a stage is for: where new pieces start, work, ready to post, or posted. */
export type StageKind = 'idea' | 'make' | 'post' | 'live'

export type Studio = { id: string; name: string; createdAt: number }

export type Channel = {
  id: string
  studioId: string
  name: string
  dir: 'ltr' | 'rtl'
  /** How a running number reads: "CASE #{n}". Null: no running number. */
  counter: string | null
  perDayMin: number | null
  perDayMax: number | null
  platforms: string[]
  nextNumber: number
  position: number
  /** Context the team and the AI work from: what it is about, for whom, in what language and voice. */
  about: string
  audience: string
  language: string
  voice: string
  /** The few recurring themes it covers. */
  pillars: string[]
}

export type TemplatePage = { name: string; body: string }

export type SeriesField = { id: string; name: string; type: 'text' | 'link' | 'number' }

export type Series = {
  id: string
  studioId: string
  /** Prefix of its pieces' keys: "BIX" → BIX-12. */
  key: string
  name: string
  format: string
  channelId: string | null
  pages: TemplatePage[]
  fields: SeriesField[]
  nextSeq: number
  position: number
}

export type Stage = {
  id: string
  studioId: string
  name: string
  kind: StageKind
  /** Pieces here wait for a person's approve or send back. */
  review: boolean
  /** Where "send back" goes by default (a stage id); null = stays here. */
  backTo: string | null
  /** Entering this stage gives the piece its channel's next running number. */
  numbers: boolean
  doneBy: string
  position: number
}

export type Decision = 'approved' | 'sent-back'

export type Piece = {
  id: string
  studioId: string
  seriesId: string
  seq: number
  title: string
  channelId: string | null
  stageId: string
  number: number | null
  decision: Decision | null
  decidedAt: number | null
  postAt: string | null
  sprintId: string | null
  fields: Record<string, string>
  droppedAt: number | null
  droppedReason: string | null
  createdBy: string
  createdAt: number
  updatedAt: number
}

export type PiecePage = {
  id: string
  pieceId: string
  name: string
  body: string
  position: number
  version: number
  updatedBy: string | null
  updatedAt: number
}

export type PieceEventKind =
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
  pieceId: string
  kind: PieceEventKind
  userId: string
  text: string
  /** Seconds into the video a comment is about. */
  videoAt: number | null
  data: Record<string, unknown>
  createdAt: number
}

export type PostState = 'todo' | 'live' | 'failed' | 'gone'

export type Post = {
  id: string
  pieceId: string
  platform: string
  url: string | null
  state: PostState
  postedAt: number | null
  postedBy: string | null
  note: string | null
}

export type PostNumbers = {
  postId: string
  hours: number
  views: number | null
  follows: number | null
  likes: number | null
  /** 'manual' when a person typed them, else the tool an agent read them with (e.g. 'vidiq'). */
  source: string
  readAt: number
}

/** `access`: someone asked to see a channel their role leaves out. */
export type NotificationKind = 'mention' | 'sent-back' | 'comment' | 'assigned' | 'access'

export type Notification = {
  id: string
  userId: string
  studioId: string
  pieceId: string | null
  kind: NotificationKind
  text: string
  by: string | null
  createdAt: number
  doneAt: number | null
}

export type StudioMember = { studioId: string; userId: string; role: StudioRole; channels: string[] }

export type StudioFolder = { id: string; studioId: string; name: string; createdAt: number }

/** Where a file's bytes are: the studio bucket, or this server's disk when no bucket is set up. */
export type FileStorage = 's3' | 'disk'

export type StudioFile = {
  id: string
  studioId: string
  folderId: string | null
  pieceId: string | null
  name: string
  mime: string
  size: number
  storage: FileStorage
  /** The object's key in the bucket, or its path under the media folder. */
  key: string
  /** Uploading until the bytes arrived. */
  state: 'uploading' | 'ready'
  uploadedBy: string
  createdAt: number
}

export type Sprint = {
  id: string
  studioId: string
  name: string
  /** First and last day, YYYY-MM-DD. */
  starts: string
  ends: string
  goal: string
  /** A number to reach ("10000"), typed progress counts toward it. */
  target: number | null
  targetLabel: string
  createdAt: number
}

/** Progress toward a sprint's target, typed by someone on a day. */
export type SprintCount = { sprintId: string; day: string; value: number; by: string }
