import { useNavigate } from 'react-router'

import { Segmented } from '../components/Segmented'
import { wsUrl } from '../helpers/urls'
import { t } from '../i18n/t'

/** BOARD · TABLE · CALENDAR: the same pieces three ways (the calendar is its own page). */
export function PiecesViewSwitch({
  ws,
  view,
  onView,
}: {
  ws: string
  view: 'board' | 'table'
  onView: (v: 'board' | 'table') => void
}) {
  const navigate = useNavigate()
  return (
    <Segmented
      variant="joined"
      label={t('common.view')}
      value={view}
      onChange={(v) => (v === 'calendar' ? void navigate(wsUrl(ws, 'studio/calendar')) : onView(v))}
      options={[
        { value: 'board' as const, label: t('studio.piecesViewSwitch.board') },
        { value: 'table' as const, label: t('studio.piecesViewSwitch.table') },
        { value: 'calendar' as const, label: t('studio.piecesViewSwitch.calendar') },
      ]}
    />
  )
}
