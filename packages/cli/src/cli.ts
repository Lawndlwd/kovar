#!/usr/bin/env node
import { runCli } from './commands.js'
import { serveMcp } from './mcp-server.js'

// `kovar`: sign an agent in to kovar and serve it kovar's tools (see commands.ts).
process.exitCode = await runCli(
  process.argv.slice(2),
  { out: (line) => process.stdout.write(`${line}\n`), err: (line) => process.stderr.write(`${line}\n`) },
  serveMcp,
)
