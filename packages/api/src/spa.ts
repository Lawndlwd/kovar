import { readFileSync } from 'node:fs'
import path from 'node:path'

import type { NextFunction, Request, Response } from 'express'

/**
 * The app's own pages (index.html): home, sign-in, invite, approving an agent (`kovar login`),
 * workspaces. The one list: the gate (auth/guard.ts) sends a signed-out visitor of any of these to
 * the sign-in page.
 */
export const isAppPage = (p: string) =>
  p === '/' || p === '/login' || p.startsWith('/invite/') || p === '/connect' || p === '/w' || p.startsWith('/w/')

/**
 * What the browser may reach on the AI server through kovar: its API only (the chat talks to it).
 * opencode's own web UI is never served.
 */
export const isOpencodeApi = (url: string) => {
  const p = url.split('?', 1)[0] ?? ''
  return p === '/api' || p.startsWith('/api/')
}

/** index.html with its link-preview picture at the app's full address (`/og-image.png` → `https://…/og-image.png`). */
export const absoluteLinkPicture = (html: string, origin: string) =>
  html.replace(/(<meta property="og:image" content=")\//, `$1${origin.replace(/\/$/, '')}/`)

/**
 * The web app's pages (index.html for its routes, with `csp` when given) and, when a proxy is
 * given, the AI server's /api/*. Anything else is not found.
 */
export function appFallback(
  web: string | null,
  proxy: ((req: Request, res: Response) => void) | null,
  csp?: string,
  /** The app's address: link previews need the picture's full address (og:image). */
  origin?: string,
) {
  let page: string | undefined
  return (req: Request, res: Response, next: NextFunction) => {
    if (web && req.method === 'GET' && isAppPage(req.path)) {
      if (csp) res.setHeader('Content-Security-Policy', csp)
      res.setHeader('Cache-Control', 'no-cache')
      if (!origin) {
        res.sendFile(path.join(web, 'index.html'))
        return
      }
      page ??= absoluteLinkPicture(readFileSync(path.join(web, 'index.html'), 'utf8'), origin)
      res.type('html').send(page)
      return
    }
    if (proxy && isOpencodeApi(req.path)) {
      proxy(req, res)
      return
    }
    next()
  }
}
