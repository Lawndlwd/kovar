import { createServer, type RequestListener, type Server } from 'node:http'

import { afterEach } from 'vitest'

// supertest's request(app) listens on every interface and then calls 127.0.0.1: when another
// program on the machine holds that port number on 127.0.0.1 only, it answers instead, and tests
// fail at random. A server bound to 127.0.0.1 gets a port that is really free there.

const open = new Set<Server>()

afterEach(async () => {
  await Promise.all(
    [...open].map(
      (s) =>
        new Promise<void>((resolve) => {
          s.close(() => resolve())
        }),
    ),
  )
  open.clear()
})

/** `app` on a free port of 127.0.0.1, for supertest; closed after the test. */
export function serve(app: RequestListener): Promise<Server> {
  const server = createServer(app)
  open.add(server)
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => resolve(server))
  })
}
