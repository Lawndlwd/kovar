import { codeOf, errorMessage, statusOf } from '@kovar/jobs'
import type { NextFunction, Request, Response } from 'express'

const field = (err: unknown, key: string): unknown =>
  typeof err === 'object' && err !== null ? Reflect.get(err, key) : undefined

/** Node file-system errors that mean the request was wrong, not the server. */
const CODE_STATUS: Partial<Record<string, number>> = { ENOENT: 404, EEXIST: 409, ENOTDIR: 400 }

function statusFor(err: unknown, invalid: boolean): number {
  if (invalid) return 400
  const status = statusOf(err)
  if (status !== undefined) return status
  // Express's own errors (body too large, bad JSON) carry `statusCode`.
  const statusCode = field(err, 'statusCode')
  if (typeof statusCode === 'number') return statusCode
  return CODE_STATUS[codeOf(err) ?? ''] ?? 500
}

/**
 * Every error thrown by a route ends here: ZodError → 400 with the issues, `status` → itself,
 * ENOENT → 404, EEXIST → 409, anything else → 500 (logged with the request id). The body is
 * `{ error }`, plus the current `mtime` (or studio page, `current`) for conflicts that carry one, and `stepUp` when a fresh
 * passkey check is needed. An unexpected error's message stays in the log: it can name paths and
 * internals. A 5xx thrown on purpose (httpError: the AI server is off, email isn't set up…) says why.
 */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const invalid = field(err, 'name') === 'ZodError'
  const status = statusFor(err, invalid)
  const requestId = res.getHeader('x-request-id')
  if (status >= 500) console.error(JSON.stringify({ level: 'error', requestId, path: req.path }), err)
  const message = field(err, 'message')
  const mtime = field(err, 'mtime')
  const retryAfter = field(err, 'retryAfter')
  if (typeof retryAfter === 'number') res.setHeader('Retry-After', String(Math.ceil(retryAfter / 1000)))
  const shown = invalid ? errorMessage(err) : typeof message === 'string' ? message : 'Internal error'
  res.status(status).json({
    error: status >= 500 && statusOf(err) === undefined ? 'Internal error' : shown,
    ...(typeof mtime === 'number' ? { mtime } : {}),
    ...(field(err, 'stepUp') === true ? { stepUp: true } : {}),
    // A studio page saved over a newer version: the page as it is now, for the editor to show.
    ...(status === 409 && typeof field(err, 'current') === 'object' ? { current: field(err, 'current') } : {}),
  })
}
