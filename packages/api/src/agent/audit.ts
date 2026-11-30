import type { DatabaseSync } from 'node:sqlite'

import { AgentConnectionStore } from '@kovar/db'
import type { NextFunction, Request, Response } from 'express'

import type { SignedAgent } from './signed-agent.js'

const READS = new Set(['GET', 'HEAD', 'OPTIONS'])

/** The studio a path is about (`/kovar/api/ws/<studio>/…`), if any. */
function studioOfPath(path: string): string | null {
  const m = /^\/kovar\/api\/ws\/([^/]+)\//.exec(path)
  if (!m?.[1]) return null
  try {
    return decodeURIComponent(m[1])
  } catch {
    return null
  }
}

/**
 * The audit of signed-in agents: every write one makes (or tries: a refused one too, with its
 * status) is kept once it is answered, with where and when. Reads only mark the connection as used.
 */
export function agentAudit(db: DatabaseSync, agentOf: (req: Request) => SignedAgent | undefined) {
  const connections = new AgentConnectionStore(db)
  return (req: Request, res: Response, next: NextFunction) => {
    if (READS.has(req.method)) {
      next()
      return
    }
    const signed = agentOf(req)
    if (signed) {
      const path = req.originalUrl.split('?', 1)[0] ?? ''
      res.on('finish', () => {
        connections.record(signed.connection.id, studioOfPath(path), req.method, path, res.statusCode)
      })
    }
    next()
  }
}
