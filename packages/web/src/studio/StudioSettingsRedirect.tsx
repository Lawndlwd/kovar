import { Navigate, useParams } from 'react-router'

import { sectionFrom } from '../helpers/settingsSections'
import { wsUrl } from '../helpers/urls'

/** The studio's settings moved into Settings: an old address (studio/settings/members…) lands on its section. */
export function StudioSettingsRedirect({ ws }: { ws: string }) {
  const section = sectionFrom(useParams().tab)
  return <Navigate to={wsUrl(ws, section ? `settings/${section}` : 'settings')} replace />
}
