import { IconButton } from '../components/IconButton'
import { SearchTrigger } from '../components/SearchTrigger'
import { Wordmark } from '../components/Wordmark'
import { hhmm, sameDay, weekdayShort } from '../helpers/dates'
import { FEATURES } from '../helpers/features'
import { upcoming } from '../helpers/runs'
import { useCurrentUser } from '../hooks/useUsers'
import { t } from '../i18n/t'
import { IconSearch, IconSidebar, IconSpin } from '../icons'
import type { Theme } from '../types/shell'
import type { WorkspaceData } from '../types/workspace'
import { VoiceCall } from '../voice/VoiceCall'
import { AccountMenu } from './AccountMenu'
import { Notifications } from './Notifications'
import { useShell } from './ShellContext'

export function TopBar({
  data,
  theme,
  setTheme,
  narrow,
  sideIcons,
  onToggleSide,
}: {
  data: WorkspaceData
  theme: Theme
  setTheme: (t: Theme) => void
  narrow: boolean
  /** Whether the sidebar shows as icons, and the toggle for it (⌘\\). */
  sideIcons: boolean
  onToggleSide: () => void
}) {
  const shell = useShell()
  const now = new Date()
  const running = data.jobs.filter((j) => j.running).length
  const next = upcoming(data.jobs, now)[0]
  const nextLabel = next
    ? sameDay(next.time, now)
      ? hhmm(next.time)
      : `${weekdayShort(next.time)} ${hhmm(next.time)}`
    : null
  const me = useCurrentUser()
  const dockOpen = shell.dock !== 'rail'

  return (
    <header className="top">
      <span className="top-left">
        {!narrow && (
          <IconButton
            small
            className="side-toggle"
            label={sideIcons ? t('shell.topBar.widenTheSidebar') : t('shell.topBar.collapseTheSidebar')}
            aria-pressed={sideIcons}
            onClick={onToggleSide}
          >
            <IconSidebar size={17} style={sideIcons ? { transform: 'scaleX(-1)' } : undefined} />
          </IconButton>
        )}
        <Wordmark wordClass="hide-narrow" />
      </span>
      {!narrow && (
        <SearchTrigger
          className="top-search"
          placeholder={t('shell.topBar.searchPiecesFilesPages')}
          onOpen={shell.openPalette}
        />
      )}
      <div className="row g8 top-actions" style={{ marginInlineStart: 'auto' }}>
        {narrow && (
          <IconButton label={t('shell.topBar.searchOrRunA')} data-tour="palette" onClick={shell.openPalette}>
            <IconSearch />
          </IconButton>
        )}
        {!narrow && FEATURES.ai && (
          <button
            className={`aistat${dockOpen ? ' on' : ''}`}
            aria-label={dockOpen ? t('shell.topBar.aiStatusClose') : t('shell.topBar.aiStatusOpen')}
            aria-pressed={dockOpen}
            data-tour="chat"
            onClick={shell.toggleDock}
          >
            {running > 0 && <IconSpin />}
            {running > 0 ? t('shell.topBar.runningRunning', { running }) : t('shell.topBar.idle')}
            {nextLabel && (
              <>
                <span style={{ opacity: 0.5 }}>·</span>
                {t('shell.topBar.nextNextlabel', { nextLabel })}
              </>
            )}
            <span className="hide-narrow" style={{ opacity: 0.5 }}>
              ·
            </span>
            <span className="hide-narrow">⌘J</span>
          </button>
        )}
        {FEATURES.voice && <VoiceCall />}
        <Notifications data={data} />
        <AccountMenu name={me?.name} theme={theme} setTheme={setTheme} />
      </div>
    </header>
  )
}
