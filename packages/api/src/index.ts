import { mkdirSync } from 'node:fs'
import type { IncomingMessage, Server } from 'node:http'
import path from 'node:path'
import type { Duplex } from 'node:stream'

import { ChatSessionStore, openDatabase, UserStore } from '@kovar/db'
import { opencodeAuthHeader, OpencodeClient, workspacesRoot } from '@kovar/jobs'

import { createApp } from './app.js'
import { authConfigFromEnv } from './auth/config.js'
import { guardUpgrade, userOfUpgrade } from './auth/guard.js'
import { Auth } from './auth/service.js'
import { internalApp } from './internal.js'
import { type ApiSettings, readApiSettings } from './settings.js'
import { diskStorage, s3Storage } from './studio/file-storage.js'
import { createAgentHub } from './voice/agents.js'
import { DEFAULT_LIVE_MODEL, geminiConnect } from './voice/gemini.js'
import { voiceUpgrade, voiceWorkspace } from './voice/upgrade.js'
import { createWebSearch } from './voice/web-search.js'

// A crash leaves the process in an unknown state: log it and let the container restart us.
process.on('unhandledRejection', (err) => {
  console.error('[api] unhandled rejection', err)
  process.exit(1)
})
process.on('uncaughtException', (err) => {
  console.error('[api] uncaught exception', err)
  process.exit(1)
})

let settings: ApiSettings
try {
  settings = readApiSettings()
} catch (err) {
  console.error(`[api] ${err instanceof Error ? err.message : String(err)}`)
  process.exit(1)
}
const root = workspacesRoot()
const ai = settings.shared.ai
const opencodeAuth = ai ? opencodeAuthHeader(ai.password) : undefined

// Sign-in is always on. The only way around it is KOVAR_INSECURE_DEV=1, refused in production and
// then only listening on this machine.
const insecure = settings.insecureDev
if (insecure && settings.production) {
  console.error('[api] KOVAR_INSECURE_DEV is not allowed in production')
  process.exit(1)
}
if (ai && !settings.shared.internal.token) {
  console.error(
    '[api] the AI is on (OPENCODE_PASSWORD) but KOVAR_INTERNAL_TOKEN is missing: its tools could not reach kovar',
  )
  process.exit(1)
}

let auth: Auth | undefined
if (!insecure) {
  const cfg = authConfigFromEnv(process.env)
  mkdirSync(cfg.dir, { recursive: true })
  const db = openDatabase(cfg.dbPath)
  auth = new Auth(cfg, db)
}

// Insecure dev keeps studios in its own database, next to the real one but never it, with one local owner.
let devStudio: { db: ReturnType<typeof openDatabase>; actor: { id: string; name: string; role: 'owner' } } | undefined
if (insecure) {
  mkdirSync(path.dirname(settings.devDb), { recursive: true })
  const db = openDatabase(settings.devDb)
  const users = new UserStore(db)
  if (!users.get('dev')) users.create('dev', 'dev', { name: 'You', role: 'owner' })
  devStudio = { db, actor: { id: 'dev', name: 'You', role: 'owner' } }
}

// Studio Library files: in the bucket when there is one, else on this server's disk.
const library =
  'bucket' in settings.library
    ? s3Storage(settings.library.s3, settings.library.bucket, fetch, Date.now, settings.uploadLinkSeconds)
    : diskStorage(settings.library.dir)
if (library.kind === 'disk') console.warn('[api] studio files are kept on this server (set KOVAR_S3_BUCKET to use S3)')

const opencodeClient = ai ? new OpencodeClient({ baseUrl: ai.url, password: ai.password }) : undefined
const app = createApp({
  workspacesRoot: root,
  features: settings.features,
  webDist: settings.webDist,
  ...(ai && opencodeClient
    ? {
        opencodeUrl: ai.url,
        ...(opencodeAuth ? { opencodeAuth } : {}),
        opencodeClient,
        opencodeConfigPath: settings.ai?.configPath,
        opencodeSkillsDir: settings.ai?.skillsDir,
        draftFallbackAgent: settings.shared.jobs.defaultAgent,
      }
    : {}),
  ...(auth ? { auth } : {}),
  logRequests: true,
  ...(devStudio ? { devStudio } : {}),
  library,
  maxUpload: settings.maxUploadBytes,
  mailDailyLimit: settings.mailDailyLimit,
})

const setupCode = auth ? await auth.newSetupCode() : null
const host = insecure ? '127.0.0.1' : '0.0.0.0'
const server = app.listen(settings.port, host, () => {
  console.log(`[api] listening on ${host}:${settings.port}, workspaces root ${root}, AI ${ai ? ai.url : 'off'}`)
  if (insecure) console.warn('[api] KOVAR_INSECURE_DEV: no sign-in, localhost only')
  else console.log(`[api] sign-in on for ${auth?.cfg.origin}${auth?.cfg.cfAccess ? ' behind Cloudflare Access' : ''}`)
  if (setupCode) {
    console.log(
      `\n  No passkey yet. Open ${auth?.cfg.origin}/login and enter this one-time setup code (valid 1 hour):\n\n      ${setupCode}\n`,
    )
  }
})
// The voice (voice/): its own WebSocket per call; background agents and quick web lookups run as kovar
// AI sessions (lookups with the lean "search" agent, on KOVAR_SEARCH_MODEL when set).
// The voice's agents and lookups are AI sessions too: each is the caller's, like their chats.
const people = auth?.db ?? devStudio?.db
const chats = people ? new ChatSessionStore(people) : undefined
const claim = (sessionId: string, owner: string, workspace: string) => chats?.claim(sessionId, owner, workspace)
const agentHub = opencodeClient ? createAgentHub(opencodeClient, { onSession: claim }) : undefined
const studioDb = auth?.db ?? devStudio?.db
const voiceSettings = settings.voice
const voice =
  studioDb && voiceSettings && opencodeClient && agentHub
    ? voiceUpgrade({
        db: studioDb,
        hub: agentHub,
        root,
        key: () => voiceSettings.key,
        connect: geminiConnect,
        model: voiceSettings.model ?? DEFAULT_LIVE_MODEL,
        ...(voiceSettings.voice ? { voice: voiceSettings.voice } : {}),
        search: voiceSettings.search,
        webSearch: createWebSearch(opencodeClient, {
          onSession: claim,
          fallbackAgent: settings.shared.jobs.defaultAgent,
          ...(settings.ai?.searchModel ? { model: settings.ai.searchModel } : {}),
        }),
        callerOf: async (req) => {
          if (devStudio) return devStudio.actor
          const u = auth ? await userOfUpgrade(auth, req) : undefined
          return u ? { id: u.id, name: u.name, role: u.role } : undefined
        },
      })
    : null
// The only websocket is the voice's: nothing is forwarded to the AI server's own (the chat streams
// over /api/event, which the gate filters per person).
const upgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
  if (voice && voiceWorkspace(req.url) !== null) voice(req, socket, head)
  else socket.destroy()
}
server.on('upgrade', auth ? guardUpgrade(auth, upgrade) : upgrade)

// What the product's AI reaches through its MCP tools, on its own port: only the AI server reaches
// it. Only with the AI on.
const servers: Server[] = [server]
const internalToken = settings.shared.internal.token
if (ai && internalToken) {
  servers.push(
    internalApp(internalToken, auth?.db ?? devStudio?.db, {
      workspacesRoot: root,
      files: { storage: library, maxUpload: settings.maxUploadBytes },
    }).listen(settings.internalPort, host, () => {
      console.log(`[api] internal (AI tools) on ${host}:${settings.internalPort}`)
    }),
  )
}

/** How long open requests (and live streams) get to finish before they are cut. */
const DRAIN_MS = 10_000

// Docker stops a container with SIGTERM: stop taking requests, let the running ones finish, close
// the database cleanly (so its WAL is checkpointed), then exit.
let stopping = false
function shutdown(signal: string) {
  if (stopping) return
  stopping = true
  console.log(`[api] ${signal}: shutting down`)
  const closed = servers.map(
    (s) =>
      new Promise<void>((resolve) => {
        s.close(() => resolve())
        s.closeIdleConnections()
      }),
  )
  // Live streams never end by themselves.
  setTimeout(() => {
    for (const s of servers) s.closeAllConnections()
  }, DRAIN_MS).unref()
  agentHub?.close()
  void Promise.all(closed).then(() => {
    auth?.db.close()
    devStudio?.db.close()
    console.log('[api] stopped')
    process.exit(0)
  })
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
