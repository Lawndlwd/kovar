import { lazy } from 'react'

import { loadChunk } from '../helpers/chunks'

/** The markdown editor (Milkdown), loaded on first use: it is large and most views don't need it. */
export const LazyMarkdownEditor = lazy(() =>
  loadChunk(() => import('./markdown/MarkdownEditor')).then((m) => ({ default: m.MarkdownEditor })),
)
