import { lazy } from 'react'

import { loadChunk } from '../helpers/chunks'

/** The code editor (CodeMirror), loaded on first use. */
export const LazyCodeEditor = lazy(() =>
  loadChunk(() => import('./CodeEditor')).then((m) => ({ default: m.CodeEditor })),
)
