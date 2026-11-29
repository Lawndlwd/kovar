import { Card } from '../components/Card'
import { Segmented } from '../components/Segmented'
import { t } from '../i18n/t'
import { useShell } from '../shell/ShellContext'
import type { Theme } from '../types/shell'
import { LanguageCard } from './LanguageCard'

/** Settings › General: the theme and the language, for this browser. */
export function GeneralSection() {
  const shell = useShell()
  return (
    <>
      <Card title={t('settings.settingsView.appearance')} meta={t('settings.settingsView.thisBrowser')}>
        <div className="row between wrap g12">
          <span className="small muted">{t('settings.settingsView.followTheSystemOr')}</span>
          <Segmented<Theme>
            label={t('common.theme')}
            value={shell.theme}
            onChange={shell.setTheme}
            options={[
              { value: 'system', label: t('settings.settingsView.system') },
              { value: 'light', label: t('settings.settingsView.light') },
              { value: 'dark', label: t('settings.settingsView.dark') },
            ]}
          />
        </div>
      </Card>
      <LanguageCard />
    </>
  )
}
