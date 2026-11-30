import { hostname } from 'node:os'
import { parseArgs } from 'node:util'

import { readCredentials, removeCredentials, writeCredentials } from './credentials.js'
import { deviceLogin, type LoginCode } from './device-login.js'
import { errorMessage } from './errors.js'
import { openBrowser } from './open-browser.js'
import { remoteCall, signedInRemote, useSignIn } from './remote.js'
import { readCliSettings } from './settings.js'

// The `kovar` command: sign an agent in (its member approves it in the web app), see who it is,
// sign it out, and serve kovar's tools to Claude Code or any MCP client.

const HELP = `kovar: work with kovar from an AI agent (Claude Code, Codex, any MCP client)
(run it as \`npx kovar-cli <command>\`, or \`kovar <command>\` once installed with npm install -g kovar-cli)

  kovar login [address] [--name "Claude Code · MacBook"] [--no-browser]
      Sign in: a page opens in kovar, you check the code and approve. The agent then acts as you,
      with what you allow there. Address: https://your-kovar (or KOVAR_URL).
  kovar whoami      Who this agent is, and where it may work
  kovar logout      Sign out (the token stops working at once)
  kovar mcp         Serve kovar's tools over stdio:  claude mcp add kovar -- npx -y kovar-cli mcp

Behind Cloudflare Access, set CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET (a service token) for login.
`

/** Where the command writes: its lines, and its errors. */
export type Io = { out: (line: string) => void; err: (line: string) => void }

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10)

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const str = (v: unknown) => (typeof v === 'string' ? v : '')

/** "Production (agent), Shorts (reader)" from /agent/me. */
function describeMe(me: unknown): string[] {
  if (!isRecord(me)) return []
  const user = isRecord(me.user) ? str(me.user.name) : ''
  const c = isRecord(me.connection) ? me.connection : {}
  const studios = Array.isArray(me.studios)
    ? me.studios.filter(isRecord).map((s) => `${str(s.name)} (${str(s.role)})`)
    : []
  return [
    `${str(c.name)}, acting as ${user}`,
    `Studios: ${studios.join(', ') || 'none yet'}`,
    `AI memory and jobs: ${me.ai === true ? 'yes' : 'no'}`,
    `Until ${typeof c.expiresAt === 'number' ? day(c.expiresAt) : '?'}`,
  ]
}

async function login(positionals: string[], values: { name?: string; browser: boolean }, io: Io): Promise<number> {
  const s = readCliSettings()
  const before = readCredentials(s.credentials)
  const url = positionals[0] ?? s.url ?? before?.url
  if (!url || !URL.canParse(url)) {
    io.err('Which kovar? kovar login https://your-kovar (or set KOVAR_URL)')
    return 1
  }
  const creds = await deviceLogin({
    url,
    client: values.name?.trim() || `kovar · ${hostname()}`,
    access: s.access,
    onCode: (c: LoginCode) => {
      io.out(`Open ${c.url}`)
      io.out(`and check that it shows the code ${c.userCode} (it works for ${Math.round(c.expiresIn / 60)} minutes).`)
      io.out('Waiting for your approval…')
      if (values.browser) openBrowser(c.url)
    },
  })
  writeCredentials(s.credentials, creds)
  // A sign-in this one replaces stops working too.
  if (before && before.token !== creds.token)
    await remoteCall(signedInRemote(before), 'POST', '/agent/logout').catch(() => undefined)
  io.out(`Signed in as ${creds.user} (${creds.name}), until ${day(creds.expiresAt)}.`)
  io.out('Give an agent the tools:  claude mcp add kovar -- npx -y kovar-cli mcp')
  return 0
}

async function whoami(io: Io): Promise<number> {
  const c = readCredentials(readCliSettings().credentials)
  if (!c) {
    io.err('Not signed in: kovar login https://your-kovar')
    return 1
  }
  const me = await remoteCall(signedInRemote(c), 'GET', '/agent/me')
  io.out(`Signed in to ${c.url}`)
  for (const line of describeMe(me)) io.out(line)
  return 0
}

async function logout(io: Io): Promise<number> {
  const s = readCliSettings()
  const c = readCredentials(s.credentials)
  if (!c) {
    io.out('Not signed in.')
    return 0
  }
  // Already revoked or expired: signing out here is all that is left.
  await remoteCall(signedInRemote(c), 'POST', '/agent/logout').catch(() => undefined)
  removeCredentials(s.credentials)
  io.out(`Signed out of ${c.url}.`)
  return 0
}

/** Runs `kovar <args>`; its exit code. `serve` starts the MCP server (kept apart: it owns stdio). */
export async function runCli(args: string[], io: Io, serve: () => Promise<void>): Promise<number> {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      name: { type: 'string' },
      'no-browser': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  })
  const [command, ...rest] = positionals
  try {
    switch (values.help ? 'help' : command) {
      case 'login':
        return await login(rest, { name: values.name, browser: !values['no-browser'] }, io)
      case 'logout':
        return await logout(io)
      case 'whoami':
        return await whoami(io)
      case 'mcp':
        useSignIn()
        await serve()
        return 0
      case undefined:
      case 'help':
        io.out(HELP)
        return 0
      default:
        io.err(`Unknown command: ${command}\n\n${HELP}`)
        return 1
    }
  } catch (err) {
    io.err(errorMessage(err))
    return 1
  }
}
