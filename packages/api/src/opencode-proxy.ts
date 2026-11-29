import http, { type IncomingMessage } from 'node:http'

import type { Request, Response } from 'express'

import { filterEventStream } from './helpers/chat-access.js'

// The AI server's API (/api/*), reached through the app's own domain, so opencode never needs a
// public address: the chat (web/src/chat) talks to it from the browser, event stream included.
// opencode wants HTTP Basic auth; the proxy adds it, so the browser never holds opencode's password
// and only kovar's own sign-in (auth/guard) stands in front.

const HOP = ['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'upgrade', 'te', 'trailer']

function forwardHeaders(req: IncomingMessage, target: URL, auth?: string): http.OutgoingHttpHeaders {
  const headers: http.OutgoingHttpHeaders = { ...req.headers, host: target.host }
  for (const h of HOP) delete headers[h]
  // The browser talks to the app's origin; opencode would treat that Origin as a foreign site.
  delete headers.origin
  delete headers.authorization
  if (auth) headers.authorization = auth
  return headers
}

export function opencodeProxy(
  targetUrl: string,
  auth?: string,
  /** For an event stream: the sessions this request may see (the gate's filter), else all. */
  eventFilter?: (req: Request) => ((sessionId: string) => boolean) | undefined,
) {
  const target = new URL(targetUrl)
  return (req: Request, res: Response) => {
    const url = new URL(req.originalUrl, target)
    const upstream = http.request(url, { method: req.method, headers: forwardHeaders(req, target, auth) }, (up) => {
      const headers = { ...up.headers }
      for (const h of HOP) delete headers[h]
      // A refusal must not open the browser's own password box.
      delete headers['www-authenticate']
      res.writeHead(up.statusCode ?? 502, headers)
      // Event streams must reach the browser as they arrive, with only the events it may see.
      if (up.headers['content-type']?.includes('text/event-stream')) {
        res.flushHeaders()
        const visible = eventFilter?.(req)
        if (visible) {
          up.pipe(filterEventStream(visible)).pipe(res)
          return
        }
      }
      up.pipe(res)
    })
    upstream.on('error', (err) => {
      if (res.headersSent) res.destroy(err)
      else res.status(502).json({ error: `AI server unreachable: ${err.message}` })
    })
    req.on('aborted', () => upstream.destroy())
    req.pipe(upstream)
  }
}
