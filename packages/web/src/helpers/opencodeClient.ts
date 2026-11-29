import { OpenCode } from '@opencode/client'

// The AI server's API, reached on kovar's own address: the api forwards /api/* to opencode and adds
// its password, so the browser never holds it. One client for the app: its event stream is shared
// by every chat that listens.

let client: ReturnType<typeof OpenCode.make> | undefined

export function opencode(): ReturnType<typeof OpenCode.make> {
  client ??= OpenCode.make({ baseUrl: window.location.origin })
  return client
}
