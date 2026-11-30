import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'

import { ApiError } from './api'
import { ConnectPage } from './auth/ConnectPage'
import { InvitePage } from './auth/InvitePage'
import { LoginPage } from './auth/LoginPage'
import { DialogProvider } from './components/Dialog'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Home } from './home/Home'
import { applyLanguageToDocument } from './i18n/t'
import { workspaceViews } from './routes'
import { Layout } from './shell/Layout'
// oxlint-disable-next-line import/no-unassigned-import -- the typefaces (stylesheets)
import './fonts'

// oxlint-disable-next-line import/no-unassigned-import -- CSS import
import './kovar.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      // File changes arrive as live events (Layout), which invalidate what they touch.
      staleTime: 30_000,
      // A 4xx won't change on retry; a network error or a 5xx gets one more try.
      retry: (failures, err) => failures < 1 && !(err instanceof ApiError && err.status < 500),
    },
  },
})

applyLanguageToDocument()

const root = document.getElementById('root')
if (!root) throw new Error('Root element not found')

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <DialogProvider>
        <BrowserRouter>
          {/* Last resort: a crash outside any view (the shell itself) still shows a way out. */}
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/invite/:code" element={<InvitePage />} />
              <Route path="/connect" element={<ConnectPage />} />
              <Route path="/w/:ws" element={<Layout />}>
                {workspaceViews()}
                {/* Chat is rendered by Layout (always mounted) so its state survives navigation. */}
                <Route path="chat" element={null} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ErrorBoundary>
        </BrowserRouter>
      </DialogProvider>
    </QueryClientProvider>
  </StrictMode>,
)
