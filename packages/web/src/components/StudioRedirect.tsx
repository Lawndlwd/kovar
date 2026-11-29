import { Navigate, useParams } from 'react-router'

import { wsUrl } from '../helpers/urls'

/** Sends an address that no longer exists (files, boards, calendar…) to the workspace's studio. */
export function StudioRedirect() {
  const { ws = '' } = useParams()
  return <Navigate to={wsUrl(ws, 'studio')} replace />
}
