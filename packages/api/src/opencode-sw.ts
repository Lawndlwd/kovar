import type { Request, Response } from 'express'

// opencode's web UI, which kovar used to show in its chat dock, registered /sw.js with scope "/":
// sharing kovar's origin, its worker answered every navigation with opencode's own page. The chat is
// now kovar's own and opencode's web UI is never served, but browsers that opened the old chat still
// have that worker. kovar answers /sw.js with one that replaces it: it handles nothing, and the first
// time it finds opencode's precache it deletes it and reloads open tabs. Once no browser can still
// hold opencode's worker, this can go.
export const OPENCODE_SW_REPLACEMENT = `self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const stale = (await caches.keys()).filter((name) => name.startsWith('workbox-'))
      if (stale.length === 0) return
      await Promise.all(stale.map((name) => caches.delete(name)))
      const tabs = await self.clients.matchAll({ type: 'window' })
      await Promise.allSettled(
        tabs.filter((tab) => tab.frameType === 'top-level').map((tab) => tab.navigate(tab.url)),
      )
    })(),
  )
})
`

export function opencodeSwReplacement(_req: Request, res: Response) {
  res.type('text/javascript')
  res.setHeader('Cache-Control', 'no-cache')
  res.send(OPENCODE_SW_REPLACEMENT)
}
