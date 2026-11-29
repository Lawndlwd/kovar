import { randomUUID } from 'node:crypto'

import type { NextFunction, Request, Response } from 'express'

/** Health checks every 30 s would drown everything else. */
const QUIET = new Set(['/kovar/api/health'])

/**
 * One JSON line per request, when it ends: method, path (never the query string, which can carry
 * codes), status, duration and a request id, also sent back as `x-request-id` so a user's report
 * can be matched to the log line. Errors (error-handler.ts) log the same id.
 */
export function requestLog(req: Request, res: Response, next: NextFunction): void {
  const id = randomUUID()
  const started = performance.now()
  res.setHeader('x-request-id', id)
  res.on('close', () => {
    if (QUIET.has(req.path) && res.statusCode < 400) return
    // stdout, one line each: the log collector (Docker) reads it as is.
    process.stdout.write(
      `${JSON.stringify({
        t: new Date().toISOString(),
        level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
        id,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        ms: Math.round(performance.now() - started),
      })}\n`,
    )
  })
  next()
}
