import { readPref, writePref } from './prefs'

// The docked chat reopens the conversation you were in, per workspace, instead of a fresh one on
// every page load.

const key = (ws: string) => `kovar:chatSession:${ws}`

export const lastChatSession = (ws: string) => readPref(key(ws), '') || null

export function rememberChatSession(ws: string, id: string | null) {
  writePref(key(ws), id ?? '')
}

/** Does the AI server still have this session (it may have been deleted)? The client loads with the chat, not the app. */
export async function sessionExists(id: string): Promise<boolean> {
  try {
    const { opencode } = await import('../helpers/opencodeClient')
    await opencode().session.get({ sessionID: id })
    return true
  } catch {
    return false
  }
}
