import type { ChatSessionStore } from '@kovar/db'
import { httpError, notFound, type OpencodeClient } from '@kovar/jobs'
import { type Request, Router } from 'express'

import { wsOf } from './workspace-param.js'

/** Who asks: the signed-in person (or the one local user of insecure dev). */
type PersonOf = (req: Request) => string | undefined

/**
 * The docked chat's own routes. A workspace's chats are created here, in the workspace folder (the
 * browser doesn't know where that is), and each is recorded as its creator's: everyone sees and
 * opens only their own (opencode-gate keeps it so on the AI server's API).
 */
/** The calls the chat routes make on the AI server. */
type ChatAi = Pick<OpencodeClient, 'createSession' | 'listSessions' | 'deleteSession'>

export function chatRoutes(opencode?: ChatAi, chats?: ChatSessionStore, personOf?: PersonOf): Router {
  const r = Router({ mergeParams: true })

  const context = async (req: Request) => {
    const ws = await wsOf(req)
    if (!opencode) throw httpError(503, 'The AI server is not configured')
    return { ws, opencode, person: personOf?.(req) }
  }

  // The workspace's folder, as the AI server knows it: the chat lists models, agents and commands for it.
  r.get('/location', async (req, res) => {
    const { ws } = await context(req)
    res.json({ directory: ws.path })
  })

  r.post('/session', async (req, res) => {
    const { ws, opencode: ai, person } = await context(req)
    const id = await ai.createSession(ws.path)
    if (person) chats?.claim(id, person, ws.name)
    res.status(201).json({ id })
  })

  // The asker's own conversations in this workspace, newest first, leaving out empty ones.
  r.get('/sessions', async (req, res) => {
    const { ws, opencode: ai, person } = await context(req)
    if (!person || !chats) {
      res.json([])
      return
    }
    const mine = new Set(chats.listFor(person, ws.name))
    const all = await ai.listSessions(ws.path)
    // opencode names a conversation after its first message: one still untitled was never used.
    res.json(all.filter((s) => mine.has(s.id) && s.title))
  })

  // Deletes one of the asker's own conversations, on the AI server and here. Someone else's, or a
  // job's run, answers as if it didn't exist.
  r.delete('/sessions/:id', async (req, res) => {
    const { opencode: ai, person } = await context(req)
    const { id } = req.params
    if (!person || !chats || chats.ownerOf(id) !== person) throw notFound('Unknown conversation')
    await ai.deleteSession(id)
    chats.forget(id)
    res.status(204).end()
  })

  return r
}
