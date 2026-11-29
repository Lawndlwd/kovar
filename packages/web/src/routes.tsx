import { lazy, type ReactNode } from 'react'
import { Navigate, Route } from 'react-router'

import { StudioRedirect } from './components/StudioRedirect'
import { ViewBoundary } from './components/ViewBoundary'
import { loadChunk } from './helpers/chunks'
import { FEATURES } from './helpers/features'

// Each view is its own chunk, loaded the first time it opens.
const JobsView = lazy(() => loadChunk(() => import('./jobs/JobsView').then((m) => ({ default: m.JobsView }))))

const MemoryView = lazy(() => loadChunk(() => import('./memory/MemoryView').then((m) => ({ default: m.MemoryView }))))

const StudioView = lazy(() => loadChunk(() => import('./studio/StudioView').then((m) => ({ default: m.StudioView }))))

const OpencodeView = lazy(() =>
  loadChunk(() => import('./opencode/OpencodeView').then((m) => ({ default: m.OpencodeView }))),
)

const SettingsView = lazy(() =>
  loadChunk(() => import('./settings/SettingsView').then((m) => ({ default: m.SettingsView }))),
)

const view = (el: ReactNode) => <ViewBoundary>{el}</ViewBoundary>

/** The views under /w/:ws — used by the main page and by every split pane, so they always match. */
export function workspaceViews() {
  return (
    <>
      <Route index element={<Navigate to="studio" replace />} />
      <Route path="studio/*" element={view(<StudioView />)} />
      {/* The AI's views exist only with the AI on. */}
      {FEATURES.ai && <Route path="memory" element={view(<MemoryView />)} />}
      {FEATURES.ai && <Route path="jobs" element={view(<JobsView />)} />}
      {FEATURES.ai && <Route path="opencode" element={view(<OpencodeView />)} />}
      {FEATURES.ai && <Route path="opencode/*" element={view(<OpencodeView />)} />}
      <Route path="settings" element={view(<SettingsView />)} />
      <Route path="settings/:section" element={view(<SettingsView />)} />
      {/* Old addresses (files, boards, calendar…) land on the studio. */}
      <Route path="*" element={<StudioRedirect />} />
    </>
  )
}
