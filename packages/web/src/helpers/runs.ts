import type { JobRow } from '../types/jobs'

/** A run that didn't succeed: it failed or was stopped after the time limit. */
export const isFailedRun = (status: string | undefined) => status === 'failed' || status === 'timeout'

/** Upcoming scheduled runs across all jobs, soonest first. */
export function upcoming(jobs: JobRow[], now = new Date()): Array<{ time: Date; job: string }> {
  const out: Array<{ time: Date; job: string }> = []
  for (const j of jobs) {
    if (!j.job?.enabled) continue
    for (const iso of j.nextRuns) {
      const time = new Date(iso)
      if (time > now) out.push({ time, job: j.name })
    }
  }
  return out.toSorted((a, b) => a.time.getTime() - b.time.getTime())
}
