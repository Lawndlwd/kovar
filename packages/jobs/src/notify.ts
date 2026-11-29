import type { RunRecord } from './runs.js'
import { readSettings } from './settings.js'

export type NotifyTarget = {
  workspace: string
  job: string
  run: RunRecord
  link?: string
}

export type Push = {
  title: string
  body: string
  /** ntfy tags, shown as emoji (the webhook doesn't get them). */
  tags: string
  priority?: 'default' | 'high'
  /** Opened when the notification is tapped. */
  link?: string | undefined
}

/**
 * Push a notification to whatever is set up, each optional: an ntfy topic (ntfy.sh or self-hosted)
 * and a webhook that gets it as JSON ({ title, body, priority, link }), for Slack, Discord, n8n…
 * Never throws: a notification that can't be sent is logged.
 */
export async function push({ title, body, tags, priority = 'default', link }: Push): Promise<void> {
  const { ntfy, webhook } = readSettings().notify
  const text = body.slice(0, 300)
  const sends: Array<Promise<void>> = []
  if (ntfy) {
    // Header values must stay ASCII (fetch rejects others); ntfy renders tags as emoji.
    const headers: Record<string, string> = { Title: title, Tags: tags, Priority: priority }
    if (link) headers.Click = link
    if (ntfy.token) headers.Authorization = `Bearer ${ntfy.token}`
    sends.push(send('ntfy', `${ntfy.url}/${encodeURIComponent(ntfy.topic)}`, { method: 'POST', headers, body: text }))
  }
  if (webhook) {
    sends.push(
      send('webhook', webhook, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title, body: text, priority, ...(link ? { link } : {}) }),
      }),
    )
  }
  await Promise.all(sends)
}

async function send(name: string, target: string, init: RequestInit): Promise<void> {
  try {
    const res = await fetch(target, init)
    if (!res.ok) console.error(`[notify] ${name} responded ${res.status}`)
  } catch (err) {
    console.error(`[notify] ${name} failed:`, err)
  }
}

/** A job's run, pushed. */
export async function notify({ workspace, job, run, link }: NotifyTarget): Promise<void> {
  const ok = run.status === 'ok'
  await push({
    title: `${job} (${workspace}): ${run.status}`,
    tags: ok ? 'white_check_mark,robot' : 'x,warning',
    priority: ok ? 'default' : 'high',
    link,
    body: run.summary || '(no output)',
  })
}

export function shouldNotify(policy: 'always' | 'failure' | 'never', run: RunRecord): boolean {
  if (policy === 'never') return false
  if (policy === 'failure') return run.status !== 'ok'
  return true
}

/** Link that opens the run's session inside the app's Chat view. */
export function sessionLink(workspace: string, sessionId?: string): string | undefined {
  const app = readSettings().appUrl
  if (!app || !sessionId) return undefined
  return `${app}/w/${encodeURIComponent(workspace)}/chat?session=${encodeURIComponent(sessionId)}`
}
