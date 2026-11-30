import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import type { NextFunction, Request, Response } from 'express'

/**
 * What the browser may hand a page. The voice call needs the microphone on kovar's own pages
 * (`self`): `microphone=()` refused it to every page, so the mic closed again the moment it opened.
 * Frames from elsewhere still get nothing.
 */
export const PERMISSIONS_POLICY = 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()'

/** Browser hardening on every response (the app, its API, and opencode's pages through the proxy). */
export function securityHeaders(https: boolean) {
  return (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Permissions-Policy', PERMISSIONS_POLICY)
    if (https) res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains')
    next()
  }
}

/**
 * The Content-Security-Policy for the app's page: its own scripts only (plus the inline theme
 * script, allowed by hash), styles and fonts from itself only, no plugins, no base or
 * form tricks, framed only by itself. `mediaHosts` may serve videos, pictures and PDFs too (the bucket
 * of a production workspace). Pages show https pictures and YouTube players (no-cookie) from links.
 */
export function pageCsp(indexHtmlPath: string, mediaHosts: string[] = []): string {
  const html = readFileSync(indexHtmlPath, 'utf8')
  const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
    (m) =>
      `'sha256-${createHash('sha256')
        .update(m[1] ?? '')
        .digest('base64')}'`,
  )
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    // Pictures linked in a page show from wherever they are (https only).
    "img-src 'self' data: blob: https:",
    ["media-src 'self' blob:", ...mediaHosts].join(' '),
    // Library uploads go straight to the bucket.
    ["connect-src 'self'", ...mediaHosts].join(' '),
    // YouTube players (its no-cookie domain) and PDFs from the bucket show inside pages.
    ["frame-src 'self' https://www.youtube-nocookie.com", ...mediaHosts].join(' '),
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; ')
}
