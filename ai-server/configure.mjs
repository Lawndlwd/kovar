#!/usr/bin/env node
// Merge kovar's pieces into an opencode config file without clobbering user settings:
//   - the kovar-jobs MCP server (schedule jobs from chat)
//   - our skills (studio, studio-numbers, schedule-job…), copied into <config dir>/skills/ so every skill,
//     agent and command lives in one folder the app can manage (the OpenCode page). A skill is copied
//     once: after that the copy is yours to edit or delete (the page can reset it to kovar's version).
//     A skill kovar no longer ships (RETIRED) is removed again, since its tools are gone.
//   - a "job" agent used for unattended scheduled runs, a "search" one for the voice's web lookups,
//     and a "writer" one that drafts email templates
//   - the kovar plugin (the folder packages/jobs/dist/opencode-plugin, loaded through its server.js): the
//     AI's memory, see packages/jobs/src/opencode-plugin/server.ts
//   - opencode v1 → v2 fixes for custom providers, which v2 reads differently (see v2Compat)
//
// Usage: node ai-server/configure.mjs <config-file>
// Env:   KOVAR_MCP_PATH, KOVAR_PLUGIN_PATH, KOVAR_SKILLS_DIR, WORKSPACES_ROOT, TZ, NTFY_*, KOVAR_INTERNAL_TOKEN and
//        KOVAR_API_INTERNAL_URL are forwarded to the MCP server.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const target = process.argv[2]
if (!target) {
  console.error('usage: configure.mjs <config-file>')
  process.exit(1)
}

const mcpPath = process.env.KOVAR_MCP_PATH || path.resolve(here, '../packages/jobs/dist/mcp.js')
// v2 loads local plugins from a folder, never a single file.
const pluginPath = process.env.KOVAR_PLUGIN_PATH || path.join(path.dirname(mcpPath), 'opencode-plugin')
const skillsDir = process.env.KOVAR_SKILLS_DIR || path.resolve(here, 'skills')

let config = {}
if (existsSync(target)) {
  try {
    config = JSON.parse(readFileSync(target, 'utf8'))
  } catch (err) {
    console.error(`[configure] ${target} is not plain JSON (${err.message}); leaving it untouched`)
    process.exit(0)
  }
}

const env = { WORKSPACES_ROOT: process.env.WORKSPACES_ROOT || '/workspace' }
if (process.env.TZ) env.TZ = process.env.TZ
// Connected accounts are read through the api's internal port (see packages/jobs/src/connections).
// The token stays an {env:…} reference, so it is never written into this file.
if (process.env.KOVAR_INTERNAL_TOKEN) {
  env.KOVAR_INTERNAL_TOKEN = '{env:KOVAR_INTERNAL_TOKEN}'
  // Docker sets http://api:3002; without it the MCP client uses the local api (127.0.0.1:3002).
  if (process.env.KOVAR_API_INTERNAL_URL) env.KOVAR_API_INTERNAL_URL = process.env.KOVAR_API_INTERNAL_URL
}

config.$schema ??= 'https://opencode.ai/config.json'
config.mcp ??= {}
config.mcp['kovar-jobs'] = {
  type: 'local',
  command: ['node', mcpPath],
  environment: env,
  enabled: true,
}

// One entry for our plugin, in v2's `plugins`; an old one (v1's `plugin` file entry, another install
// path) is replaced, the user's own are kept.
const pluginUrl = `file://${pluginPath}`
const entryPath = (p) => String(Array.isArray(p) ? p[0] : typeof p === 'object' && p ? p.package : p)
const isOurs = (p) => /\/opencode-plugin(\.js|\/?)$/.test(entryPath(p))
if (config.plugin) {
  config.plugin = config.plugin.filter((p) => !isOurs(p))
  if (!config.plugin.length) delete config.plugin
}
config.plugins = [...(config.plugins ?? []).filter((p) => !isOurs(p)), pluginUrl]

// opencode v2 reads two v1 provider settings differently; keep what they did under v1:
//   - a custom provider without `npm` was OpenAI-compatible; v2 refuses it ("Unsupported package"),
//   - a model's `options.max_tokens` capped the answer; v2 ignores it and sends its own, larger cap.
for (const [id, provider] of Object.entries(config.provider ?? {})) {
  if (!provider || typeof provider !== 'object') continue
  if (!provider.npm && provider.options?.baseURL && provider.models) {
    provider.npm = '@ai-sdk/openai-compatible'
    console.log(`[configure] provider ${id}: npm = @ai-sdk/openai-compatible (opencode v2 needs it)`)
  }
  for (const [modelId, model] of Object.entries(provider.models ?? {})) {
    const max = model?.options?.max_tokens
    if (typeof max === 'number' && model.limit?.output === undefined) {
      model.limit = { ...model.limit, output: max }
      console.log(`[configure] model ${id}/${modelId}: limit.output = ${max} (from options.max_tokens)`)
    }
  }
}

// Older versions pointed opencode at the app's skills folder; the skills are now copied instead.
if (config.skills?.paths) {
  config.skills.paths = config.skills.paths.filter((p) => p !== skillsDir)
  if (!config.skills.paths.length) delete config.skills.paths
  if (!Object.keys(config.skills).length) delete config.skills
}

const ownSkills = path.join(path.dirname(target), 'skills')
const seededFile = path.join(ownSkills, '.kovar-seeded')
let seeded = []
try {
  seeded = JSON.parse(readFileSync(seededFile, 'utf8'))
} catch {}
// Skills kovar seeded once and no longer ships: their tools are gone, so the copy is removed. A
// skill of the same name the user made themselves (never in .kovar-seeded) is left alone.
const RETIRED = ['messaging', 'becoming', 'training', 'kanban', 'calendar', 'daily-brief', 'permissions']
const removed = []
for (const name of RETIRED) {
  if (!seeded.includes(name)) continue
  rmSync(path.join(ownSkills, name), { recursive: true, force: true })
  seeded = seeded.filter((s) => s !== name)
  removed.push(name)
}
const copied = []
for (const d of existsSync(skillsDir) ? readdirSync(skillsDir, { withFileTypes: true }) : []) {
  if (!d.isDirectory() || seeded.includes(d.name)) continue
  const to = path.join(ownSkills, d.name)
  if (!existsSync(to)) {
    cpSync(path.join(skillsDir, d.name), to, { recursive: true })
    copied.push(d.name)
  }
  seeded.push(d.name)
}
mkdirSync(ownSkills, { recursive: true })
writeFileSync(seededFile, `${JSON.stringify(seeded)}\n`)

config.agent ??= {}
config.agent.job ??= {
  description: 'Runs scheduled jobs unattended (no questions, no approvals).',
  mode: 'primary',
  permission: {
    edit: 'allow',
    bash: 'allow',
    webfetch: 'allow',
    websearch: 'allow',
    question: 'deny',
    external_directory: 'deny',
    doom_loop: 'deny',
  },
}

// Quick web lookups for the voice (packages/api/src/voice/web-search.ts): only the web tools, so its
// prompt is small and it answers in seconds. Its model is chosen per lookup (KOVAR_SEARCH_MODEL).
config.agent.search ??= {
  description: "Quick web lookups for kovar's voice: searches, reads a page or two, answers in a few sentences.",
  mode: 'primary',
  hidden: true,
  steps: 6,
  prompt:
    "You look things up on the web for kovar's voice assistant, which reads your answer aloud. Be quick: search, open a page only when the results don't already answer it, then answer. Plain short sentences, no markdown, lists or links. Never ask questions.",
  permission: {
    '*': 'deny',
    websearch: 'allow',
    webfetch: 'allow',
  },
}

// Drafts a studio's email templates (packages/api/src/mail/template-draft.ts): it only writes, so it
// may only read (never edit, run or fetch). One read-only tool, not none: OpenCode's free models refuse
// a request that carries no tools at all ("Free usage limit reached"), while every other agent works.
const WRITER_PERMISSION = { '*': 'deny', read: 'allow' }
config.agent.writer ??= {
  description: 'Drafts the emails a kovar studio sends its contacts, as JSON with a subject and a body.',
  mode: 'primary',
  hidden: true,
  steps: 3,
  prompt:
    'You write short, warm, clear emails for a small content studio. Answer only with what you are asked for, in the format asked. Never ask questions.',
  permission: WRITER_PERMISSION,
}
// A writer made before that (no tools at all, one step) is brought up to date.
if (JSON.stringify(config.agent.writer.permission) === JSON.stringify({ '*': 'deny' })) {
  config.agent.writer.permission = WRITER_PERMISSION
  if (config.agent.writer.steps === 1) config.agent.writer.steps = 3
}

mkdirSync(path.dirname(target), { recursive: true })
writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`)
console.log(
  `[configure] wrote ${target} (mcp: ${mcpPath}, plugin: ${pluginPath}${copied.length ? `, added skills: ${copied.join(', ')}` : ''}${removed.length ? `, removed retired skills: ${removed.join(', ')}` : ''})`,
)
