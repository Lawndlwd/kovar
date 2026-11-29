import { type ReactNode, Suspense } from 'react'
import { useLocation } from 'react-router'

import { ErrorBoundary } from './ErrorBoundary'
import { Loading } from './Loading'

/** A lazy view: a skeleton while its code loads, and a contained error if it crashes. */
export function ViewBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<Loading />}>{children}</Suspense>
    </ErrorBoundary>
  )
}
