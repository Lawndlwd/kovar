import { httpError } from '@kovar/jobs'
import type { NextFunction, Request, Response } from 'express'

import { mayGrantAi } from './routes.js'
import { connectionToken, type SignedAgent } from './signed-agent.js'

/**
 * In front of the AI's memory and jobs: a person passes (the guard checked their session); an agent
 * signed in by a member passes only when they gave it the AI, for its studio, and writes only when
 * it may write. Any other token is refused.
 */
export function aiScope(agentOf: (req: Request) => SignedAgent | undefined) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!connectionToken(req)) {
      next()
      return
    }
    const signed = agentOf(req)
    if (!signed) throw httpError(401, 'This sign-in has ended: run `kovar login` again')
    const { connection, user } = signed
    if (!connection.ai || !mayGrantAi(user.role))
      throw httpError(403, "This agent wasn't given the AI's memory and jobs")
    const ws: unknown = Reflect.get(req.params, 'ws')
    if (typeof ws === 'string' && connection.studioId !== null && ws !== connection.studioId)
      throw httpError(403, "This agent's sign-in doesn't open this studio")
    if (connection.access === 'read' && req.method !== 'GET') throw httpError(403, 'This agent may only read')
    next()
  }
}
