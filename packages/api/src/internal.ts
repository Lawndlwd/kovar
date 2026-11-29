import { createHash, timingSafeEqual } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

import { UserStore } from '@kovar/db'
import express, { type NextFunction, type Request, type Response } from 'express'

import { errorHandler } from './middleware/error-handler.js'
import type { Actor } from './studio/context.js'
import type { FileStorage } from './studio/file-storage.js'
import { studioRoutes } from './studio/routes.js'

// The api's internal side: what the product's AI reaches through its MCP tools (packages/jobs
// connections/client.ts). A separate app on its own port (KOVAR_INTERNAL_PORT, 3002), reachable
// only on the compose network: the Cloudflare tunnel points at the public port, never this one.
// Every request carries KOVAR_INTERNAL_TOKEN. The AI reads the team (read-only) and works in the
// studios as the agent "ai", through the same routes the web uses: it never opens the database.

const digest = (s: string) => createHash('sha256').update(s).digest()

/** Constant-time check of the bearer token (hashing first makes the lengths equal). */
function bearer(token: string) {
  const expected = digest(token)
  return (req: Request, res: Response, next: NextFunction) => {
    const auth = req.get('authorization') ?? ''
    const given = auth.startsWith('Bearer ') ? auth.slice(7) : ''
    if (given && timingSafeEqual(digest(given), expected)) {
      next()
      return
    }
    res.status(401).json({ error: 'Unauthorized' })
  }
}

/** The studios, for the AI: it works in any of them as the agent "ai" (studio/access.ts says what it may do). */
export type InternalStudio = { workspacesRoot: string; files: { storage: FileStorage; maxUpload: number } }

const AI: Actor = { id: 'ai', name: 'AI', role: 'member', agent: { studioId: null } }

export function internalApp(token: string, db?: DatabaseSync, studio?: InternalStudio) {
  const app = express()
  app.disable('x-powered-by')
  app.use(bearer(token))
  if (db && studio) {
    app.set('workspacesRoot', studio.workspacesRoot)
    app.use(
      '/internal/ws/:ws/studio',
      studioRoutes(db, () => AI, studio.files),
    )
  }

  if (db) {
    const users = new UserStore(db)
    app.get('/internal/users', (_req, res) => {
      res.json(users.list().map((u) => ({ id: u.id, name: u.name, role: u.role })))
    })
  }

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' })
  })
  app.use(errorHandler)
  return app
}
