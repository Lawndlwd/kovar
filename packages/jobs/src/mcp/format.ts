import { defaultTimezone } from '../helpers/dates.js'
import { type Job, nextRuns } from '../job-file.js'

// What the job tools answer with (the answer itself is formatted by kovar-cli's `safe`).

export function definedOnly(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) result[key] = value
  }
  return result
}

export function describeJob(job: Job) {
  const tz = job.timezone || defaultTimezone()
  const runs = nextRuns(job).map((d) =>
    d.toLocaleString('en-GB', { timeZone: tz, dateStyle: 'full', timeStyle: 'short' }),
  )
  return {
    name: job.name,
    when: job.schedule ? `cron "${job.schedule}"` : `once at ${job.at}`,
    timezone: tz,
    enabled: job.enabled,
    nextRuns: runs,
    warning: job.enabled && runs.length === 0 ? 'This job will never run (date in the past?)' : undefined,
  }
}
