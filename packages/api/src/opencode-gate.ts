import type { ChatSessionStore } from '@kovar/db'
import { httpError, notFound } from '@kovar/jobs'
import type { NextFunction, Request, Response } from 'express'

import { chatRequest } from './helpers/chat-access.js'

/** The live stream's filter for each request the gate let through: which sessions it may show. */
const visibleOf = new WeakMap<Request, (sessionId: string) => boolean>()

/** For the proxy: the sessions this event stream may show, when the gate set a filter. */
export const eventFilterOf = (req: Request) => visibleOf.get(req)

/**
 * Stands in front of the AI server's API: each chat session is its owner's alone (see
 * helpers/chat-access). A session someone else owns answers as if it didn't exist; one with no
 * owner (a scheduled job's run) is the workspace's, open to everyone. Deleting goes through kovar.
 */
export function opencodeGate(chats: ChatSessionStore, personOf: (req: Request) => string | undefined) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const person = personOf(req)
    if (!person) throw httpError(401, 'Sign in required')
    const r = chatRequest(req.method, req.path)
    switch (r.kind) {
      case 'global':
        next()
        return
      case 'events':
        visibleOf.set(req, (id) => {
          const owner = chats.ownerOf(id)
          return owner === undefined || owner === person
        })
        next()
        return
      case 'session': {
        const owner = chats.ownerOf(r.sessionId)
        if (owner !== undefined && owner !== person) throw notFound('Unknown conversation')
        next()
        return
      }
      case 'denied':
        throw httpError(403, 'Not available through kovar')
    }
  }
}
