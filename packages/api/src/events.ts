import path from 'node:path'

import { type FSWatcher, watch } from 'chokidar'
import type { Request, Response } from 'express'

import { watchIgnored } from './helpers/watch-ignore.js'
import { readApiSettings } from './settings.js'
import { wsOf } from './workspace-param.js'

type Listener = (event: { type: string; path: string }) => void

type Shared = {
  watcher: FSWatcher
  listeners: Set<Listener>
  /** Bumped on every change seen: lets callers cache what they derive from the files. */
  version: number
}

// One watcher per workspace, shared by all connected browsers, closed when the last one leaves.
const watchers = new Map<string, Shared>()
let ignored: ((p: string) => boolean) | undefined

function subscribe(wsPath: string, listener: Listener): () => void {
  let shared = watchers.get(wsPath)
  if (!shared) {
    const watcher = watch(wsPath, {
      ignoreInitial: true,
      ignored: (p: string) => (ignored ??= watchIgnored(readApiSettings().watchIgnore))(path.relative(wsPath, p)),
      depth: 12,
    })
    const listeners = new Set<Listener>()
    watcher.on('all', (type, file) => {
      if (shared) shared.version++
      const rel = path.relative(wsPath, file).split(path.sep).join('/')
      for (const l of listeners) l({ type, path: rel })
    })
    watcher.on('error', () => {})
    shared = { watcher, listeners, version: 0 }
    watchers.set(wsPath, shared)
  }
  shared.listeners.add(listener)
  return () => {
    shared.listeners.delete(listener)
    if (shared.listeners.size === 0) {
      void shared.watcher.close()
      watchers.delete(wsPath)
    }
  }
}

/**
 * Tells the browsers watching a workspace that something changed outside its files (studio data in
 * the database): `rel` is a pseudo path the web app maps to queries, e.g. ".kovar/studio".
 */
export function announce(wsPath: string, rel: string): void {
  const shared = watchers.get(wsPath)
  if (!shared) return
  shared.version++
  for (const l of shared.listeners) l({ type: 'change', path: rel })
}

export function createEventsHandler() {
  return async function eventsHandler(req: Request, res: Response): Promise<void> {
    const ws = await wsOf(req)

    res.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    })
    res.write(': connected\n\n')
    const unsubscribe = subscribe(ws.path, (e) => res.write(`data: ${JSON.stringify(e)}\n\n`))
    const ping = setInterval(() => res.write(': ping\n\n'), 25_000)
    req.on('close', () => {
      clearInterval(ping)
      unsubscribe()
    })
  }
}
