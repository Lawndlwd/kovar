import type { JobRow, RunRecord } from './jobs'

export type Workspace = {
  name: string
  path: string
}

export type AppConfig = {
  workspacesRoot: string
  timezone: string
}

export type RunEvent = {
  job: string
  title: string
  run: RunRecord
  time: Date
}

export type WorkspaceData = {
  jobs: JobRow[]
  runs: RunEvent[]
}
