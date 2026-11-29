import { useState } from 'react'

import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { useToast } from '../components/Dialog'
import { Segmented } from '../components/Segmented'
import { Select } from '../components/Select'
import { Toggle } from '../components/Toggle'
import { t } from '../i18n/t'
import {
  applyChatDefaults,
  chatScheme,
  type ChatSettings,
  chatSettings,
  chatTheme,
  chatThemes,
  DEFAULT_CHAT_THEME,
  followsKovarTheme,
  patchChatSettings,
  reloadChat,
  setChatScheme,
  setChatTheme,
  setFollowsKovarTheme,
} from '../shell/chatAppearance'
import { useShell } from '../shell/ShellContext'
import type { Theme } from '../types/shell'

const PANELS: Array<[keyof ChatSettings['general'], string]> = [
  ['showFileTree', t('settings.chatAppearance.panel.fileTree')],
  ['showNavigation', t('settings.chatAppearance.panel.navigation')],
  ['showSearch', t('settings.chatAppearance.panel.search')],
  ['showStatus', t('settings.chatAppearance.panel.status')],
  ['showTerminal', t('settings.chatAppearance.panel.terminal')],
  ['showReasoningSummaries', t('settings.chatAppearance.panel.reasoning')],
]

/** opencode's own web UI preferences for the docked chat (this browser), edited in the kovar style. */
export function ChatAppearance() {
  const shell = useShell()
  const toast = useToast()
  const [, bump] = useState(0)
  const themes = chatThemes()
  const settings = chatSettings()
  const follow = followsKovarTheme()
  const change = (fn: () => void) => {
    fn()
    bump((n) => n + 1)
    reloadChat()
  }
  const patch = (fn: (s: ChatSettings) => void) => change(() => patchChatSettings(fn))

  return (
    <Card
      title={t('settings.chatAppearance.aiChatAppearance')}
      meta={t('settings.chatAppearance.thisBrowserOpencodeS')}
    >
      <div className="kv chat-kv">
        <span className="k">{t('common.theme')}</span>
        <div className="row g8">
          <div style={{ width: 260, maxWidth: '100%' }}>
            <Select
              compact
              searchable
              ariaLabel={t('settings.chatAppearance.chatTheme')}
              value={chatTheme() ?? DEFAULT_CHAT_THEME}
              options={themes.map((theme) => ({
                value: theme.id,
                label: theme.name || theme.id,
                text: `${theme.name} ${theme.id}`,
                hint: theme.id === DEFAULT_CHAT_THEME ? t('settings.chatAppearance.default') : undefined,
              }))}
              onChange={(id) => change(() => setChatTheme(id))}
            />
          </div>
        </div>

        <span className="k">{t('settings.chatAppearance.lightDark')}</span>
        <div className="row g12 wrap">
          <span className="row g8">
            <Toggle
              label={t('settings.chatAppearance.matchKovarSTheme')}
              checked={follow}
              onChange={(on) => change(() => setFollowsKovarTheme(on, shell.theme))}
            />
            <span className="small">
              {t('settings.chatAppearance.matchKovarTheme', {
                theme: {
                  system: t('shell.accountMenu.theme.system'),
                  light: t('shell.accountMenu.theme.light'),
                  dark: t('shell.accountMenu.theme.dark'),
                }[shell.theme],
              })}
            </span>
          </span>
          {!follow && (
            <Segmented<Theme>
              label={t('settings.chatAppearance.chatLightOrDark')}
              value={chatScheme()}
              onChange={(v) => change(() => setChatScheme(v))}
              options={[
                { value: 'system', label: t('settings.chatAppearance.system') },
                { value: 'light', label: t('settings.chatAppearance.light') },
                { value: 'dark', label: t('settings.chatAppearance.dark') },
              ]}
            />
          )}
        </div>

        {settings ? (
          <>
            <span className="k">{t('settings.chatAppearance.fontSize')}</span>
            <div style={{ width: 120 }}>
              <Select
                compact
                ariaLabel={t('settings.chatAppearance.chatFontSize')}
                value={String(settings.appearance.fontSize ?? 14)}
                options={[12, 13, 14, 15, 16, 17, 18].map((n) => ({
                  value: String(n),
                  label: t('settings.chatAppearance.nPx', { n }),
                }))}
                onChange={(v) =>
                  patch((s) => {
                    s.appearance.fontSize = Number(v)
                  })
                }
              />
            </div>

            <span className="k" style={{ alignSelf: 'start', paddingTop: 'var(--sp-1)' }}>
              {t('settings.chatAppearance.panels')}
            </span>
            <div className="chat-toggles">
              {PANELS.map(([key, label]) => (
                <span key={key} className="row g8">
                  <Toggle
                    label={label}
                    checked={!!settings.general[key]}
                    onChange={(on) =>
                      patch((s) => {
                        s.general[key] = on
                      })
                    }
                  />
                  <span className="small">{label}</span>
                </span>
              ))}
            </div>

            <span className="k">{t('settings.chatAppearance.sounds')}</span>
            <span className="row g8">
              <Toggle
                label={t('settings.chatAppearance.chatSounds')}
                checked={
                  !!(
                    settings.sounds.agentEnabled ||
                    settings.sounds.permissionsEnabled ||
                    settings.sounds.errorsEnabled
                  )
                }
                onChange={(on) =>
                  patch((s) => {
                    s.sounds.agentEnabled = on
                    s.sounds.permissionsEnabled = on
                    s.sounds.errorsEnabled = on
                  })
                }
              />
              <span className="small">{t('settings.chatAppearance.agentPermissionAndError')}</span>
            </span>
          </>
        ) : (
          <>
            <span className="k">{t('settings.chatAppearance.more')}</span>
            <span className="small muted">{t('settings.chatAppearance.openTheChatOnce')}</span>
          </>
        )}
      </div>
      <div className="row between wrap g12" style={{ marginTop: 'var(--sp-4)' }}>
        <span className="small muted">{t('settings.chatAppearance.changesReloadTheChat')}</span>
        <Button
          size="sm"
          onClick={() =>
            change(() => {
              setChatTheme(DEFAULT_CHAT_THEME)
              setFollowsKovarTheme(true, shell.theme)
              applyChatDefaults(shell.theme)
              toast(t('settings.chatAppearance.chatBackToKovar'))
            })
          }
        >
          {t('settings.chatAppearance.resetToKovarDefaults')}
        </Button>
      </div>
    </Card>
  )
}
