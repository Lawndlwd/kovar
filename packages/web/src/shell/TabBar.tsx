import { IconButton } from '../components/IconButton'
import { FEATURES } from '../helpers/features'
import { wsUrl } from '../helpers/urls'
import { useInbox } from '../hooks/useInbox'
import { useStudio } from '../hooks/useStudio'
import { t } from '../i18n/t'
import { IconCalendar, IconChat, IconMenu, IconPieces, IconStudio, IconToday } from '../icons'
import { SidebarItem } from './SidebarItem'

/**
 * Phone navigation within thumb reach, as the design's tab bar: Today (the Inbox), Pieces, Calendar,
 * Chat, and More for the drawer with everything else.
 */
export function TabBar({
  ws,
  running,
  moreOn,
  drawerOpen,
  onMore,
  onNavigate,
}: {
  ws: string
  running: number
  moreOn: boolean
  drawerOpen: boolean
  onMore: () => void
  onNavigate: () => void
}) {
  const studio = useStudio(ws).data
  const inbox = useInbox(ws, !!studio).data ?? []
  return (
    <nav
      className="tabbar"
      aria-label={t('shell.tabBar.mainSections')}
      onClick={(e) => {
        if (e.target instanceof HTMLElement && e.target.closest('a')) onNavigate()
      }}
    >
      {studio ? (
        <>
          <SidebarItem
            to={wsUrl(ws, 'studio/inbox')}
            icon={<IconToday />}
            label={t('common.today')}
            count={inbox.length || undefined}
            bad={inbox.length > 0}
          />
          <SidebarItem to={wsUrl(ws, 'studio/pieces')} icon={<IconPieces />} label={t('common.pieces')} />
          <SidebarItem to={wsUrl(ws, 'studio/calendar')} icon={<IconCalendar />} label={t('shell.tabBar.calendar')} />
        </>
      ) : (
        <SidebarItem to={wsUrl(ws, 'studio')} icon={<IconStudio />} label={t('common.studio')} />
      )}
      {FEATURES.ai && (
        <SidebarItem
          to={wsUrl(ws, 'chat')}
          icon={<IconChat />}
          label={t('shell.tabBar.chat')}
          count={running || undefined}
        />
      )}
      <IconButton
        label={t('shell.tabBar.moreSectionsAndFiles')}
        className={`tabbar-more${moreOn ? ' on' : ''}`}
        aria-expanded={drawerOpen}
        onClick={onMore}
      >
        <IconMenu />
        <span className="lbl">{t('shell.tabBar.more')}</span>
      </IconButton>
    </nav>
  )
}
