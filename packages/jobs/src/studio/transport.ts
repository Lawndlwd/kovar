import { remote, remoteStudio, type StudioTransport } from 'kovar-cli'

import { internalBaseUrl, internalCall } from '../connections/client.js'
import { readSettings } from '../settings.js'

/** kovar's own AI reaching a studio: the api's internal port, as the agent "ai". */
const internalStudio: StudioTransport = {
  call: (method, ws, route, body) =>
    internalCall(method, `/ws/${encodeURIComponent(ws)}/studio${route}`, body === undefined ? {} : { body }),
  resolve: (url) => ({
    url: `${internalBaseUrl()}${url}`,
    headers: { Authorization: `Bearer ${readSettings().internal.token ?? ''}` },
  }),
}

/**
 * How the studio tools of kovar's MCP servers reach a studio: a studio key from outside when one is
 * set (KOVAR_URL + KOVAR_AGENT_KEY), else the internal port. Never a `kovar login` sign-in: only the
 * `kovar` command uses those.
 */
export function studioTransport(): StudioTransport {
  const r = remote()
  return r ? remoteStudio(r) : internalStudio
}
