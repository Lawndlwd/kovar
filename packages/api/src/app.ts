import { existsSync } from 'node:fs'
import path from 'node:path'
import type { DatabaseSync } from 'node:sqlite'

import { ChatSessionStore, MailStore, SettingsStore } from '@kovar/db'
import { createWorkspace, defaultTimezone, listWorkspaces, type OpencodeClient } from '@kovar/jobs'
import express, { type Request } from 'express'

import { aiScope } from './agent/ai-scope.js'
import { agentAudit } from './agent/audit.js'
import { agentRoutes } from './agent/routes.js'
import { signedAgents } from './agent/signed-agent.js'
import { clientIp, guard, userOf } from './auth/guard.js'
import { pageCsp, securityHeaders } from './auth/headers.js'
import { authRoutes } from './auth/routes.js'
import type { Auth } from './auth/service.js'
import { WorkspaceBody } from './body.js'
import { chatRoutes } from './chat-routes.js'
import { createEventsHandler } from './events.js'
import { jobsRoutes } from './jobs-routes.js'
import { createMailer, type Transport } from './mail/mailer.js'
import { createOutbox, type Outbox } from './mail/outbox.js'
import { mailRoutes } from './mail/routes.js'
import { secretKey } from './mail/seal.js'
import { createTemplateDrafter } from './mail/template-draft.js'
import { unsubscribeRoutes } from './mail/unsubscribe-routes.js'
import { globalMemoryRoutes, workspaceMemoryRoutes } from './memory-routes.js'
import { errorHandler } from './middleware/error-handler.js'
import { requestLog } from './middleware/request-log.js'
import { eventFilterOf, opencodeGate } from './opencode-gate.js'
import { opencodeProxy } from './opencode-proxy.js'
import { opencodeRoutes, type RestartTiming } from './opencode-routes.js'
import { opencodeSwReplacement } from './opencode-sw.js'
import { orgRoutes } from './org-routes.js'
import { PUBLIC_FILES } from './public-files.js'
import { DEFAULT_FEATURES, type Features } from './settings.js'
import { appFallback, isOpencodeApi } from './spa.js'
import { studioActor } from './studio/agent-actor.js'
import type { Actor } from './studio/context.js'
import { diskStorage, type FileStorage } from './studio/file-storage.js'
import { studioRoutes } from './studio/routes.js'

/** kovar's own REST API. Namespaced so the root stays free for opencode's UI (see opencode-proxy). */
const API = '/kovar/api'

export type AppOptions = {
  workspacesRoot: string
  /** What's on (the AI, the voice) and the studio options the web app offers (default: all on). */
  features?: Features
  /** How email leaves (tests replace SMTP). */
  mailTransport?: Transport
  /** At most this many emails a studio sends its contacts in 24 hours (default 300). */
  mailDailyLimit?: number
  webDist?: string
  /** Forward the AI server's API (/api/*) through this app (internal URL, e.g. http://opencode:4096). */
  opencodeUrl?: string
  /** opencode's Basic auth header, added to everything forwarded there (see opencode-proxy). */
  opencodeAuth?: string
  /** The opencode config file editable from Settings. */
  opencodeConfigPath?: string
  opencodeClient?: OpencodeClient
  /** The agent that drafts emails when opencode doesn't know the "writer" one yet. */
  draftFallbackAgent?: string
  restartTiming?: RestartTiming
  /** kovar's own opencode skills (ai-server/skills), copied into the config folder at start-up. */
  opencodeSkillsDir?: string
  /**
   * Sign-in and the request guard. Without it every request is let through: only for tests and
   * `KOVAR_INSECURE_DEV` on localhost (see index.ts).
   */
  auth?: Auth
  /** One JSON log line per request (off in tests). */
  logRequests?: boolean
  /**
   * Insecure dev only (no `auth`): the studio database and the one local user every request acts
   * as. With `auth`, studios live in its database and the signed-in user acts.
   */
  devStudio?: { db: DatabaseSync; actor: Actor }
  /** Where studio Library files go (default: a `media` folder next to the workspaces root). */
  library?: FileStorage
  /** The largest file the Library takes, in bytes (default 5 GB). */
  maxUpload?: number
}

export function createApp(opts: AppOptions) {
  const features = opts.features ?? DEFAULT_FEATURES
  const app = express()
  app.disable('x-powered-by')
  app.set('workspacesRoot', opts.workspacesRoot)
  if (opts.logRequests) app.use(requestLog)
  const { auth } = opts
  let outbox: Outbox | undefined
  if (auth) {
    // First, before any route: nothing is served to a request that doesn't pass the guard.
    app.use(securityHeaders(auth.cfg.origin.startsWith('https:')))
    app.use(guard(auth))
    // Email (Settings › Mail): invites go out with it. Its password is sealed with a key file next to the database.
    const mailKey = secretKey(auth.cfg.dir)
    const settings = new SettingsStore(auth.db)
    const mailer = createMailer(new MailStore(auth.db), mailKey, {
      orgName: () => settings.orgName(),
      transport: opts.mailTransport,
    })
    app.use(`${API}/org`, express.json(), orgRoutes(auth, settings))
    app.use(`${API}/auth`, authRoutes(auth, mailer))
    app.use(`${API}/mail`, express.json(), mailRoutes(auth, mailer, mailKey))
    // An email to a contact links here to stop the studio's emails (public: the token is the secret).
    app.use(
      `${API}/unsubscribe`,
      unsubscribeRoutes(auth.db, () => settings.orgName()),
    )
    outbox = createOutbox({ db: auth.db, mailer, origin: auth.cfg.origin, dailyLimit: opts.mailDailyLimit ?? 300 })
  }

  // Public (see guard.ts) so it says nothing but up or down: down when the database can't be read.
  app.get(`${API}/health`, (_req, res) => {
    try {
      auth?.db.prepare('SELECT 1').get()
      res.json({ ok: true })
    } catch {
      res.status(503).json({ ok: false })
    }
  })

  // Read by the browser before the app starts (index.html), so what's off is never drawn. Public: it
  // says only which features are on, and the sign-in page loads it too.
  app.get(`${API}/config.js`, (_req, res) => {
    res
      .type('text/javascript')
      .set('cache-control', 'no-cache')
      .send(`window.__KOVAR__ = ${JSON.stringify(features)}\n`)
  })

  app.get(`${API}/config`, (_req, res) => {
    res.json({ workspacesRoot: opts.workspacesRoot, timezone: defaultTimezone() })
  })

  app.get(`${API}/workspaces`, async (_req, res) => {
    res.json(await listWorkspaces(opts.workspacesRoot))
  })

  app.post(`${API}/workspaces`, express.json(), async (req, res) => {
    res.status(201).json(await createWorkspace(WorkspaceBody.parse(req.body).name, opts.workspacesRoot))
  })

  // Each chat session belongs to the person who opened it (chat-routes, opencode-gate).
  const peopleDb = auth?.db ?? opts.devStudio?.db
  const chats = peopleDb ? new ChatSessionStore(peopleDb) : undefined
  const personOf = (req: Request) => (auth ? userOf(auth, req)?.id : opts.devStudio?.actor.id)
  /** The signed-in person (a session; in insecure dev, the local user), never an agent's token. */
  const person = (req: Request): Actor | undefined => {
    if (!auth) return opts.devStudio?.actor
    const u = userOf(auth, req)
    return u ? { id: u.id, name: u.name, role: u.role } : undefined
  }
  // Agents a member signs in (`kovar login`): their sign-in, and the audit of every write they make.
  const agentOf = peopleDb ? signedAgents(peopleDb) : () => undefined
  if (peopleDb) {
    app.use(agentAudit(peopleDb, agentOf))
    app.use(
      `${API}/agent`,
      agentRoutes(peopleDb, {
        personOf: person,
        agentOf,
        ipOf: (req) => (auth ? clientIp(auth, req) : (req.socket.remoteAddress ?? 'unknown')),
        ai: features.ai,
      }),
    )
  }
  // "Write with AI" for a studio's email templates.
  const drafter =
    features.ai && opts.opencodeClient
      ? createTemplateDrafter(opts.opencodeClient, {
          fallbackAgent: opts.draftFallbackAgent,
          claim: (id, owner, workspace) => chats?.claim(id, owner, workspace),
          forget: (id) => chats?.forget(id),
        })
      : undefined

  // The AI's parts: its memory, the chat, jobs and its config. Without the AI they don't exist.
  if (features.ai) {
    app.use(`${API}/memory`, aiScope(agentOf), globalMemoryRoutes(opts.workspacesRoot))
    app.use(`${API}/ws/:ws/memory`, aiScope(agentOf), workspaceMemoryRoutes(opts.workspacesRoot))
    app.use(`${API}/ws/:ws/chat`, chatRoutes(opts.opencodeClient, chats, personOf))
  }
  const library = opts.library ?? diskStorage(path.resolve(opts.workspacesRoot, '../media'))
  const files = { storage: library, maxUpload: opts.maxUpload ?? 5 * 1024 ** 3, checkpoints: features.checkpoints }
  // Where studio files go (Studio settings › Storage): a bucket's name, never its keys.
  app.get(`${API}/storage`, (_req, res) => {
    res.json({ files: library.kind, bucket: library.kind === 's3' ? library.bucket : null })
  })
  if (auth)
    app.use(
      `${API}/ws/:ws/studio`,
      studioRoutes(auth.db, studioActor(auth.db, person, agentOf), files, { outbox, drafter }),
    )
  else if (opts.devStudio) {
    const { db, actor } = opts.devStudio
    app.use(
      `${API}/ws/:ws/studio`,
      studioRoutes(
        db,
        studioActor(db, () => actor, agentOf),
        files,
        { drafter },
      ),
    )
  }
  if (features.ai) app.use(`${API}/ws/:ws/jobs`, aiScope(agentOf), jobsRoutes())
  app.get(`${API}/ws/:ws/events`, createEventsHandler())
  if (features.ai && opts.opencodeConfigPath)
    app.use(
      `${API}/opencode`,
      opencodeRoutes(opts.opencodeConfigPath, opts.opencodeClient, opts.restartTiming, opts.opencodeSkillsDir),
    )

  app.use(API, (_req, res) => {
    res.status(404).json({ error: 'Not found' })
  })

  app.get('/sw.js', opencodeSwReplacement)

  const web = opts.webDist && existsSync(opts.webDist) ? opts.webDist : null
  const proxy =
    features.ai && opts.opencodeUrl ? opencodeProxy(opts.opencodeUrl, opts.opencodeAuth, eventFilterOf) : null
  // Only what the chat needs reaches the AI server, and each person only their own sessions.
  if (proxy && chats) {
    const gate = opencodeGate(chats, personOf)
    app.use((req, res, next) => (isOpencodeApi(req.path) ? gate(req, res, next) : next()))
  }
  if (web) app.use('/kovar/assets', express.static(path.join(web, 'kovar/assets'), { immutable: true, maxAge: '1y' }))
  // The app's icons, install manifest and link picture (web/public), on the paths browsers, phones and
  // link previews ask for; public, for the sign-in page too.
  for (const file of PUBLIC_FILES)
    if (web) app.get(`/${file}`, (_req, res) => res.sendFile(path.join(web, file), { maxAge: '1d' }))

  const mediaHosts = library.kind === 's3' ? [library.origin] : []
  const csp = auth && web ? pageCsp(path.join(web, 'index.html'), mediaHosts) : undefined
  app.use(appFallback(web, proxy, csp, auth?.cfg.origin))
  app.use(errorHandler)

  return app
}
