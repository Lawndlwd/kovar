import { opencode } from './opencodeClient'

/**
 * Sends what the person wrote to a session: "/name rest" runs the AI server's command `name` when it
 * has one, anything else is a message.
 */
export async function sendToSession(sessionId: string, text: string, commands: readonly string[]): Promise<void> {
  const command = /^\/(\S+)\s*([\s\S]*)$/.exec(text)
  if (command?.[1] && commands.includes(command[1]))
    await opencode().session.command({ sessionID: sessionId, name: command[1], text: command[2] ?? '' })
  else await opencode().session.prompt({ sessionID: sessionId, text })
}
