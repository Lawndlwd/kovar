import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { beforeEach, describe, expect, it } from 'vitest'

import { clearRunning, listRunning, markRunning, readRunning } from './active-runs.js'
import { validateJob, writeJob } from './job-file.js'
import { OpencodeClient, type SessionResult } from './opencode.js'
import { readRuns } from './runs.js'
import { Scheduler } from './scheduler.js'

/** opencode without a server: sessions are numbered, and finish when `done` says so. */
class FakeOpencode extends OpencodeClient {
  sessions = 0
  done = false
  override async createSession(): Promise<string> {
    this.sessions += 1
    return `ses_${this.sessions}`
  }
  override async promptAsync(): Promise<void> {}
  override async abort(): Promise<void> {}
  override async sessionResult(): Promise<SessionResult> {
    return { done: this.done, failed: false, text: 'Brief written' }
  }
}

let root: string
let ws: { name: string; path: string }

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'active-'))
  ws = { name: 'w', path: path.join(root, 'w') }
  await writeJob(ws.path, validateJob({ name: 'daily', schedule: '0 7 * * *', instructions: 'Do it' }))
})

describe('running jobs', () => {
  it('reads back what was marked, lists it, and nothing once cleared', async () => {
    const run = { sessionId: 'ses_1', started: '2026-09-28T07:00:00.000Z', trigger: 'manual' as const }
    await markRunning(ws.path, 'daily', run)
    expect(await readRunning(ws.path, 'daily')).toEqual(run)
    expect(await listRunning(ws.path)).toEqual([{ name: 'daily', run }])
    await clearRunning(ws.path, 'daily')
    expect(await readRunning(ws.path, 'daily')).toBeNull()
    expect(await listRunning(ws.path)).toEqual([])
  })

  it('a restarted scheduler resumes watching a run and records its result', async () => {
    const started = new Date(Date.now() - 60_000).toISOString()
    await markRunning(ws.path, 'daily', { sessionId: 'ses_old', started, trigger: 'schedule' })
    // A marker whose job file is gone is dropped.
    await markRunning(ws.path, 'deleted', { sessionId: 'ses_x', started, trigger: 'manual' })
    const client = new FakeOpencode()
    client.done = true
    const scheduler = new Scheduler(client, { root })
    await scheduler.resumeRunning()
    expect(await readRunning(ws.path, 'deleted')).toBeNull()
    await scheduler.poll()
    expect(await readRunning(ws.path, 'daily')).toBeNull()
    expect((await readRuns(ws.path, 'daily'))[0]).toMatchObject({ status: 'ok', sessionId: 'ses_old' })
  })

  it('the scheduler marks a run with its session while it runs, and clears it when it ends', async () => {
    const client = new FakeOpencode()
    const scheduler = new Scheduler(client, { root })
    await scheduler.fire(ws, 'daily', 'manual')
    expect(await readRunning(ws.path, 'daily')).toMatchObject({ sessionId: 'ses_1', trigger: 'manual' })

    // A second start while it runs is skipped and keeps the first session.
    await scheduler.fire(ws, 'daily', 'manual')
    expect((await readRuns(ws.path, 'daily'))[0]?.status).toBe('skipped')
    expect(await readRunning(ws.path, 'daily')).toMatchObject({ sessionId: 'ses_1' })

    client.done = true
    // `poll` checks runs older than 10 s: pretend it started long ago.
    const later = Date.now() + 60_000
    const realNow = Date.now
    Date.now = () => later
    try {
      await scheduler.poll()
    } finally {
      Date.now = realNow
    }
    expect(await readRunning(ws.path, 'daily')).toBeNull()
    expect((await readRuns(ws.path, 'daily'))[0]).toMatchObject({ status: 'ok', sessionId: 'ses_1' })
  })
})
