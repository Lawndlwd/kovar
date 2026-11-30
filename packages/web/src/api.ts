import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/browser'

import { encodePath } from './helpers/paths'
import { serverMessage } from './i18n/t'
import type { AgentConnection, AgentGrant, AgentRequest, StudioConnection } from './types/agents'
import type { AuthSession, AuthStatus, InviteInput, Passkey, User } from './types/auth'
import type { ChatSessionSummary } from './types/chat'
import type { JobRow, RunRecord } from './types/jobs'
import type { InviteInfo, InviteResult, MailPreview, MailSettings, PendingInvite, SmtpInput } from './types/mail'
import type { Memory, MemoryPatch, MemoryScope } from './types/memory'
import type { LibraryItem, LibraryKind, OpencodeHealth } from './types/opencode'
import type {
  Contact,
  ContactInput,
  EmailDraftRequest,
  EmailSend,
  EmailsState,
  EmailTemplate,
  EmailTemplateInput,
} from './types/outreach'
import type {
  AgentKey,
  Channel,
  ChannelInput,
  InboxItem,
  KovarUser,
  LibraryData,
  NumbersInput,
  PieceDetail,
  PieceEvent,
  PiecePage,
  PieceSummary,
  PostStats,
  Series,
  SeriesInput,
  Sprint,
  SprintInput,
  Stage,
  StageInput,
  StudioData,
  StudioFile,
  StudioFolder,
  StudioRole,
  UploadTarget,
} from './types/studio'
import type { AppConfig, Workspace } from './types/workspace'

/** A non-2xx answer from the API: `status`, and the JSON body (e.g. a 409's current mtime). */
export class ApiError extends Error {
  readonly status: number
  readonly body: unknown
  constructor(status: number, message: string, body: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

const errorText = (body: unknown): string | undefined =>
  typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string' && body.error
    ? body.error
    : undefined

const AUTH = '/kovar/api/auth'
/** Agents you sign in (`kovar login`). */
const AGENT = '/kovar/api/agent'

/** Signed out (or the session ended): go to the sign-in page, then come back here. */
function signInAgain() {
  const { pathname, search } = window.location
  if (pathname !== '/login') window.location.assign(`/login?next=${encodeURIComponent(pathname + search)}`)
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (res.status === 401 && !url.startsWith(`${AUTH}/`)) signInAgain()
  if (!res.ok) {
    const body: unknown = await res.json().catch(() => ({}))
    const error = errorText(body)
    // The server writes its messages in English; the app shows them in its own language.
    throw new ApiError(res.status, error === undefined ? `${res.status} ${res.statusText}` : serverMessage(error), body)
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 204 No Content: only req<void> callers hit this path
  if (res.status === 204) return undefined as unknown as T
  return res.json()
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

const ws = (name: string) => `/kovar/api/ws/${encodeURIComponent(name)}`
const piecePath = (w: string, id: string) => `${ws(w)}/studio/pieces/${encodeURIComponent(id)}`
const memoryBase = (scope: MemoryScope, w: string) => (scope === 'global' ? '/kovar/api/memory' : `${ws(w)}/memory`)

export const api = {
  authStatus: () => req<AuthStatus>(`${AUTH}/status`),
  setupOptions: (code: string) =>
    req<PublicKeyCredentialCreationOptionsJSON>(`${AUTH}/setup/options`, json('POST', { code })),
  setupVerify: (response: RegistrationResponseJSON, name: string) =>
    req<{ recoveryCodes: string[] }>(`${AUTH}/setup/verify`, json('POST', { response, name })),
  loginOptions: () => req<PublicKeyCredentialRequestOptionsJSON>(`${AUTH}/login/options`, json('POST', {})),
  loginVerify: (response: AuthenticationResponseJSON) =>
    req<{ ok: true }>(`${AUTH}/login/verify`, json('POST', { response })),
  recoverySignIn: (code: string) => req<{ ok: true }>(`${AUTH}/recovery`, json('POST', { code })),
  logout: () => req<void>(`${AUTH}/logout`, json('POST', {})),
  passkeys: () => req<Passkey[]>(`${AUTH}/passkeys`),
  passkeyOptions: () => req<PublicKeyCredentialCreationOptionsJSON>(`${AUTH}/passkeys/options`, json('POST', {})),
  addPasskey: (response: RegistrationResponseJSON, name: string) =>
    req<Passkey>(`${AUTH}/passkeys/verify`, json('POST', { response, name })),
  removePasskey: (id: string) => req<void>(`${AUTH}/passkeys/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  authSessions: () => req<AuthSession[]>(`${AUTH}/sessions`),
  agentRequest: (code: string) => req<AgentRequest>(`${AGENT}/requests/${encodeURIComponent(code)}`),
  approveAgent: (code: string, grant: AgentGrant) =>
    req<unknown>(`${AGENT}/requests/${encodeURIComponent(code)}/approve`, json('POST', grant)),
  denyAgent: (code: string) => req<void>(`${AGENT}/requests/${encodeURIComponent(code)}/deny`, json('POST', {})),
  myAgents: () => req<AgentConnection[]>(`${AGENT}/connections`),
  revokeMyAgent: (id: string) => req<void>(`${AGENT}/connections/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  revokeSession: (id: string) => req<void>(`${AUTH}/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  revokeOtherSessions: () => req<{ revoked: number }>(`${AUTH}/sessions/revoke-others`, json('POST', {})),
  newRecoveryCodes: () => req<{ recoveryCodes: string[] }>(`${AUTH}/recovery-codes`, json('POST', {})),

  users: () => req<User[]>(`${AUTH}/users`),
  updateUser: (id: string, patch: { name?: string; email?: string; avatar?: string; role?: string }) =>
    req<User>(`${AUTH}/users/${encodeURIComponent(id)}`, json('PATCH', patch)),
  deleteUser: (id: string) => req<void>(`${AUTH}/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createInvite: (input: InviteInput) => req<InviteResult>(`${AUTH}/invite`, json('POST', input)),
  invites: () => req<PendingInvite[]>(`${AUTH}/invites`),
  resendInvite: (id: string) => req<InviteResult>(`${AUTH}/invites/${encodeURIComponent(id)}/resend`, json('POST', {})),
  revokeInvite: (id: string) => req<void>(`${AUTH}/invites/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  inviteInfo: (code: string) => req<InviteInfo>(`${AUTH}/invite/info`, json('POST', { code })),
  org: () => req<{ name: string }>('/kovar/api/org'),
  setOrg: (name: string) => req<void>('/kovar/api/org', json('PUT', { name })),

  mail: () => req<MailSettings>('/kovar/api/mail'),
  saveSmtp: (input: SmtpInput) => req<void>('/kovar/api/mail/smtp', json('PUT', input)),
  sendTestMail: (to?: string) => req<{ sentTo: string }>('/kovar/api/mail/test', json('POST', to ? { to } : {})),
  previewMail: (kind: string, subject: string, body: string) =>
    req<MailPreview>('/kovar/api/mail/preview', json('POST', { kind, subject, body })),
  saveMailTemplate: (kind: string, subject: string, body: string) =>
    req<void>(`/kovar/api/mail/templates/${encodeURIComponent(kind)}`, json('PUT', { subject, body })),
  resetMailTemplate: (kind: string) =>
    req<void>(`/kovar/api/mail/templates/${encodeURIComponent(kind)}`, { method: 'DELETE' }),
  inviteOptions: (code: string) =>
    req<PublicKeyCredentialCreationOptionsJSON>(`${AUTH}/invite/options`, json('POST', { code })),
  inviteVerify: (code: string, response: RegistrationResponseJSON, name: string) =>
    req<{ recoveryCodes: string[]; user: Pick<User, 'id' | 'name' | 'role'>; workspace?: string }>(
      `${AUTH}/invite/verify`,
      json('POST', { code, response, name }),
    ),

  config: () => req<AppConfig>('/kovar/api/config'),
  storage: () => req<{ files: 's3' | 'disk'; bucket: string | null }>('/kovar/api/storage'),
  workspaces: () => req<Workspace[]>('/kovar/api/workspaces'),
  createWorkspace: (name: string) => req<Workspace>('/kovar/api/workspaces', json('POST', { name })),

  createChatSession: (w: string) => req<{ id: string }>(`${ws(w)}/chat/session`, json('POST', {})),
  /** The workspace's folder on the AI server: the chat's sessions, models and agents are scoped to it. */
  chatLocation: (w: string) => req<{ directory: string }>(`${ws(w)}/chat/location`),
  /** The asker's own conversations in a workspace (no one sees another's). */
  chatSessions: (w: string) => req<ChatSessionSummary[]>(`${ws(w)}/chat/sessions`),
  /** Deletes one of the asker's own conversations for good. */
  deleteChatSession: (w: string, id: string) =>
    req<void>(`${ws(w)}/chat/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  jobs: (w: string) => req<JobRow[]>(`${ws(w)}/jobs`),
  runs: (w: string, name: string) => req<RunRecord[]>(`${ws(w)}/jobs/${encodeURIComponent(name)}/runs`),
  runJob: (w: string, name: string) =>
    req<{ queued: string }>(`${ws(w)}/jobs/${encodeURIComponent(name)}/run`, { method: 'POST' }),
  setJobEnabled: (w: string, name: string, enabled: boolean) =>
    req<NonNullable<JobRow['job']>>(`${ws(w)}/jobs/${encodeURIComponent(name)}`, json('PATCH', { enabled })),
  deleteJob: (w: string, name: string) => req<void>(`${ws(w)}/jobs/${encodeURIComponent(name)}`, { method: 'DELETE' }),

  memories: (scope: MemoryScope, w: string) => req<Memory[]>(memoryBase(scope, w)),
  createMemory: (scope: MemoryScope, w: string, input: MemoryPatch & { title: string }) =>
    req<Memory>(memoryBase(scope, w), json('POST', input)),
  updateMemory: (scope: MemoryScope, w: string, file: string, patch: MemoryPatch) =>
    req<Memory>(`${memoryBase(scope, w)}/${encodeURIComponent(file)}`, json('PATCH', patch)),
  deleteMemory: (scope: MemoryScope, w: string, file: string) =>
    req<void>(`${memoryBase(scope, w)}/${encodeURIComponent(file)}`, { method: 'DELETE' }),
  /** The memory block the AI gets in its system prompt in this workspace. */
  memoryPrompt: (w: string) => req<{ text: string }>(`${ws(w)}/memory/prompt`),

  eventsUrl: (w: string) => `${ws(w)}/events`,

  opencodeConfig: () =>
    req<{ path: string; exists: boolean; mtime: number; content: string }>('/kovar/api/opencode/config'),
  saveOpencodeConfig: (content: string, baseMtime: number) =>
    req<{ mtime: number }>('/kovar/api/opencode/config', {
      method: 'PUT',
      headers: { 'content-type': 'text/plain', 'x-base-mtime': String(baseMtime) },
      body: content,
    }),
  opencodeLibrary: () => req<{ dir: string; items: LibraryItem[] }>('/kovar/api/opencode/library'),
  createLibraryItem: (kind: LibraryKind, name: string, description?: string) =>
    req<{ path: string }>('/kovar/api/opencode/library', json('POST', { kind, name, description })),
  libraryFile: (path: string) =>
    req<{ path: string; mtime: number; content: string }>(`/kovar/api/opencode/files/${encodePath(path)}`),
  saveLibraryFile: (path: string, content: string, baseMtime?: number) =>
    req<{ mtime: number }>(`/kovar/api/opencode/files/${encodePath(path)}`, {
      method: 'PUT',
      headers: { 'content-type': 'text/plain', ...(baseMtime ? { 'x-base-mtime': String(baseMtime) } : {}) },
      body: content,
    }),
  deleteLibraryEntry: (path: string) =>
    req<void>(`/kovar/api/opencode/files/${encodePath(path)}`, { method: 'DELETE' }),
  resetSkill: (name: string) =>
    req<void>(`/kovar/api/opencode/skills/${encodeURIComponent(name)}/reset`, { method: 'POST' }),
  // ── a studio's emails to its contacts ──
  contacts: (w: string) => req<Contact[]>(`${ws(w)}/studio/contacts`),
  addContact: (w: string, body: ContactInput) => req<Contact>(`${ws(w)}/studio/contacts`, json('POST', body)),
  importContacts: (w: string, contacts: ContactInput[]) =>
    req<{ added: number; skipped: number }>(`${ws(w)}/studio/contacts/import`, json('POST', { contacts })),
  updateContact: (w: string, id: string, body: Omit<ContactInput, 'email'>) =>
    req<Contact>(`${ws(w)}/studio/contacts/${encodeURIComponent(id)}`, json('PUT', body)),
  deleteContact: (w: string, id: string) =>
    req<void>(`${ws(w)}/studio/contacts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  emailTemplates: (w: string) => req<EmailTemplate[]>(`${ws(w)}/studio/email-templates`),
  addEmailTemplate: (w: string, body: EmailTemplateInput) =>
    req<EmailTemplate>(`${ws(w)}/studio/email-templates`, json('POST', body)),
  updateEmailTemplate: (w: string, id: string, body: EmailTemplateInput) =>
    req<EmailTemplate>(`${ws(w)}/studio/email-templates/${encodeURIComponent(id)}`, json('PUT', body)),
  deleteEmailTemplate: (w: string, id: string) =>
    req<void>(`${ws(w)}/studio/email-templates/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  previewEmailTemplate: (w: string, subject: string, body: string) =>
    req<MailPreview>(`${ws(w)}/studio/email-templates/preview`, json('POST', { subject, body })),
  draftEmailTemplate: (w: string, request: EmailDraftRequest) =>
    req<{ subject: string; body: string }>(`${ws(w)}/studio/email-templates/draft`, json('POST', request)),
  emails: (w: string) => req<EmailsState>(`${ws(w)}/studio/emails`),
  sendEmails: (w: string, templateId: string, contactIds: string[], link?: string) =>
    req<EmailSend[]>(`${ws(w)}/studio/emails`, json('POST', { templateId, contactIds, ...(link ? { link } : {}) })),

  // ── studio ──
  studio: (w: string) => req<StudioData>(`${ws(w)}/studio/`),
  createStudio: (w: string, name: string) => req<unknown>(`${ws(w)}/studio/`, json('POST', { name })),
  renameStudio: (w: string, name: string) => req<void>(`${ws(w)}/studio/`, json('PATCH', { name })),
  addChannel: (w: string, body: ChannelInput) => req<Channel>(`${ws(w)}/studio/channels`, json('POST', body)),
  updateChannel: (w: string, id: string, body: ChannelInput) =>
    req<Channel>(`${ws(w)}/studio/channels/${encodeURIComponent(id)}`, json('PUT', body)),
  removeChannel: (w: string, id: string) =>
    req<void>(`${ws(w)}/studio/channels/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addSeries: (w: string, body: SeriesInput) => req<Series>(`${ws(w)}/studio/series`, json('POST', body)),
  updateSeries: (w: string, id: string, body: SeriesInput) =>
    req<Series>(`${ws(w)}/studio/series/${encodeURIComponent(id)}`, json('PUT', body)),
  removeSeries: (w: string, id: string) =>
    req<void>(`${ws(w)}/studio/series/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  setStages: (w: string, stages: StageInput[]) => req<Stage[]>(`${ws(w)}/studio/stages`, json('PUT', stages)),
  pieces: (w: string) => req<PieceSummary[]>(`${ws(w)}/studio/pieces`),
  createPiece: (
    w: string,
    body: { seriesId: string; title: string; description?: string; channelId?: string | null; stageId?: string },
  ) => req<PieceSummary>(`${ws(w)}/studio/pieces`, json('POST', body)),
  piece: (w: string, id: string) => req<PieceDetail>(piecePath(w, id)),
  patchPiece: (
    w: string,
    id: string,
    body: { title?: string; channelId?: string | null; postAt?: string | null; sprintId?: string | null },
  ) => req<PieceSummary>(piecePath(w, id), json('PATCH', body)),
  movePiece: (w: string, id: string, stageId: string) =>
    req<PieceSummary>(`${piecePath(w, id)}/move`, json('POST', { stageId })),
  approvePiece: (w: string, id: string) => req<PieceSummary>(`${piecePath(w, id)}/approve`, json('POST', {})),
  sendBackPiece: (w: string, id: string, note: string, stageId?: string) =>
    req<PieceSummary>(`${piecePath(w, id)}/send-back`, json('POST', { note, ...(stageId ? { stageId } : {}) })),
  dropPiece: (w: string, id: string, reason: string) =>
    req<PieceSummary>(`${piecePath(w, id)}/drop`, json('POST', { reason })),
  restorePiece: (w: string, id: string) => req<PieceSummary>(`${piecePath(w, id)}/restore`, json('POST', {})),
  addPage: (w: string, id: string, name: string) => req<PiecePage>(`${piecePath(w, id)}/pages`, json('POST', { name })),
  savePage: (w: string, id: string, pageId: string, body: string, baseVersion: number) =>
    req<PiecePage>(`${piecePath(w, id)}/pages/${encodeURIComponent(pageId)}`, json('PUT', { body, baseVersion })),
  renamePage: (w: string, id: string, pageId: string, name: string) =>
    req<PiecePage>(`${piecePath(w, id)}/pages/${encodeURIComponent(pageId)}`, json('PATCH', { name })),
  removePage: (w: string, id: string, pageId: string) =>
    req<void>(`${piecePath(w, id)}/pages/${encodeURIComponent(pageId)}`, { method: 'DELETE' }),
  addPieceComment: (w: string, id: string, text: string, videoAt?: number) =>
    req<PieceEvent>(
      `${piecePath(w, id)}/comments`,
      json('POST', { text, ...(videoAt === undefined ? {} : { videoAt }) }),
    ),
  askPieceAccess: (w: string, id: string) =>
    req<{ asked: string[] }>(`${piecePath(w, id)}/ask-access`, { method: 'POST' }),
  removePieceComment: (w: string, id: string, eventId: string) =>
    req<void>(`${piecePath(w, id)}/comments/${encodeURIComponent(eventId)}`, { method: 'DELETE' }),
  setPostLinks: (w: string, id: string, links: Record<string, string>) =>
    req<{ live: number; total: number }>(`${piecePath(w, id)}/links`, json('PUT', { links })),
  library: (w: string) => req<LibraryData>(`${ws(w)}/studio/files`),
  createFile: (
    w: string,
    body: { name: string; mime: string; size: number; folderId?: string | null; pieceId?: string | null },
  ) => req<{ file: StudioFile; upload: UploadTarget }>(`${ws(w)}/studio/files`, json('POST', body)),
  fileDone: (w: string, id: string) =>
    req<StudioFile>(`${ws(w)}/studio/files/${encodeURIComponent(id)}/done`, json('POST', {})),
  patchFile: (w: string, id: string, body: { name?: string; folderId?: string | null; pieceId?: string | null }) =>
    req<StudioFile>(`${ws(w)}/studio/files/${encodeURIComponent(id)}`, json('PATCH', body)),
  deleteFile: (w: string, id: string) =>
    req<void>(`${ws(w)}/studio/files/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  /** A file's lasting address (it redirects to a fresh link each time); `download` saves it. */
  fileUrl: (w: string, id: string, download = false) =>
    `${ws(w)}/studio/files/${encodeURIComponent(id)}/raw${download ? '?download=1' : ''}`,
  addFolder: (w: string, name: string) => req<StudioFolder>(`${ws(w)}/studio/folders`, json('POST', { name })),
  removeFolder: (w: string, id: string) =>
    req<void>(`${ws(w)}/studio/folders/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  sprints: (w: string) => req<Sprint[]>(`${ws(w)}/studio/sprints`),
  addSprint: (w: string, body: SprintInput) => req<Sprint>(`${ws(w)}/studio/sprints`, json('POST', body)),
  updateSprint: (w: string, id: string, body: SprintInput) =>
    req<Sprint>(`${ws(w)}/studio/sprints/${encodeURIComponent(id)}`, json('PUT', body)),
  removeSprint: (w: string, id: string) =>
    req<void>(`${ws(w)}/studio/sprints/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  setSprintCount: (w: string, id: string, day: string, value: number | null) =>
    req<unknown>(`${ws(w)}/studio/sprints/${encodeURIComponent(id)}/counts/${day}`, json('PUT', { value })),
  moveSprintPieces: (w: string, id: string, to: string | null, pieceIds: string[]) =>
    req<{ moved: number }>(`${ws(w)}/studio/sprints/${encodeURIComponent(id)}/move`, json('POST', { to, pieceIds })),
  studioPeople: (w: string) => req<KovarUser[]>(`${ws(w)}/studio/people`),
  setMember: (w: string, userId: string, role: StudioRole, channels: string[]) =>
    req<void>(`${ws(w)}/studio/members/${encodeURIComponent(userId)}`, json('PUT', { role, channels })),
  removeMember: (w: string, userId: string) =>
    req<void>(`${ws(w)}/studio/members/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  agentKeys: (w: string) => req<AgentKey[]>(`${ws(w)}/studio/agents`),
  addAgentKey: (w: string, name: string, handle: string) =>
    req<{ key: AgentKey; token: string }>(`${ws(w)}/studio/agents`, json('POST', { name, handle })),
  revokeAgentKey: (w: string, id: string) =>
    req<void>(`${ws(w)}/studio/agents/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  studioConnections: (w: string) => req<StudioConnection[]>(`${ws(w)}/studio/connections`),
  revokeStudioConnection: (w: string, id: string) =>
    req<void>(`${ws(w)}/studio/connections/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addNumbers: (w: string, pieceId: string, postId: string, body: NumbersInput) =>
    req<unknown>(`${piecePath(w, pieceId)}/posts/${encodeURIComponent(postId)}/numbers`, json('POST', body)),
  studioStats: (w: string) => req<PostStats[]>(`${ws(w)}/studio/stats`),
  inbox: (w: string, done = false) => req<InboxItem[]>(`${ws(w)}/studio/inbox${done ? '?done=1' : ''}`),
  inboxDone: (w: string, noteId: string) =>
    req<void>(`${ws(w)}/studio/inbox/${encodeURIComponent(noteId)}/done`, json('POST', {})),

  opencodeHealth: () => req<OpencodeHealth>('/kovar/api/opencode/health'),
  restartOpencode: () => req<OpencodeHealth>('/kovar/api/opencode/restart', { method: 'POST' }),
}
