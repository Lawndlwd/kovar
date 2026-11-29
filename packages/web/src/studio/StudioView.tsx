import { useQueryClient } from '@tanstack/react-query'
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router'

import { Loading } from '../components/Loading'
import { canDo, isForbidden } from '../helpers/studio'
import { wsUrl } from '../helpers/urls'
import { useStudio } from '../hooks/useStudio'
import { t } from '../i18n/t'
import { CalendarView } from './CalendarView'
import { DashboardView } from './DashboardView'
import { InboxView } from './InboxView'
import { LibraryView } from './LibraryView'
import { PiecesView } from './PiecesView'
import { PieceView } from './PieceView'
import { SprintsView } from './SprintsView'
import { StudioNoAccess } from './StudioNoAccess'
import { StudioSettings } from './StudioSettings'
import { StudioSetup } from './StudioSetup'

/** The studio pages under /w/:ws/studio: pieces, a piece, the Inbox and settings; the setup when there is no studio yet. */
export function StudioView() {
  const { ws = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: studio, isLoading, error } = useStudio(ws)
  if (isLoading) return <Loading />
  if (isForbidden(error)) return <StudioNoAccess />
  if (error)
    return (
      <div className="page col g12">
        <h1 className="display">{t('common.studio')}</h1>
        <p className="lede danger-t">{error.message}</p>
      </div>
    )
  if (!studio)
    return (
      <StudioSetup
        ws={ws}
        onDone={() => {
          void qc.invalidateQueries({ queryKey: ['studio', ws] })
          void navigate(wsUrl(ws, 'studio/pieces'))
        }}
      />
    )
  return (
    <Routes>
      <Route index element={<Navigate to="pieces" replace />} />
      <Route path="pieces" element={<PiecesView ws={ws} studio={studio} />} />
      <Route path="pieces/:id" element={<PieceView ws={ws} studio={studio} />} />
      <Route path="inbox" element={<InboxView ws={ws} studio={studio} />} />
      <Route path="dashboard" element={<DashboardView ws={ws} studio={studio} />} />
      <Route path="library" element={<LibraryView ws={ws} studio={studio} />} />
      <Route path="calendar" element={<CalendarView ws={ws} studio={studio} />} />
      <Route path="sprints" element={<SprintsView ws={ws} studio={studio} />} />
      <Route
        path="settings/:tab?"
        element={
          canDo(studio.me.role, 'configure') ? (
            <StudioSettings ws={ws} studio={studio} />
          ) : (
            <Navigate to="../pieces" replace />
          )
        }
      />
      <Route path="*" element={<Navigate to="pieces" replace />} />
    </Routes>
  )
}
