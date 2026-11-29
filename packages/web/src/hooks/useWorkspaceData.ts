import { useQueries, useQuery } from '@tanstack/react-query'

import { api } from '../api'
import { FEATURES } from '../helpers/features'
import type { RunEvent, WorkspaceData } from '../types/workspace'

// What the shell derives its numbers from: the AI's jobs and their runs. Query keys match the
// Jobs view so caches (and live invalidation from the workspace event stream) are shared.

export function useWorkspaceData(ws: string): WorkspaceData {
  const jobs =
    useQuery({ queryKey: ['jobs', ws], queryFn: () => api.jobs(ws), refetchInterval: 15_000, enabled: FEATURES.ai })
      .data ?? []
  const runQs = useQueries({
    queries: jobs.map((j) => ({ queryKey: ['runs', ws, j.name], queryFn: () => api.runs(ws, j.name) })),
  })
  const runs: RunEvent[] = []
  jobs.forEach((j, i) => {
    for (const run of runQs[i]?.data ?? []) runs.push({ job: j.name, title: j.name, run, time: new Date(run.ts) })
  })
  return { jobs, runs: runs.toSorted((a, b) => b.time.getTime() - a.time.getTime()) }
}
