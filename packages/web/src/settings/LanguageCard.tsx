import { Card } from '../components/Card'
import { Select } from '../components/Select'
import { useLanguage } from '../hooks/useLanguage'
import { LANGUAGES } from '../i18n/catalogs'
import { browserLanguage, t } from '../i18n/t'
import type { LanguageChoice } from '../types/i18n'

/** Settings › General: the language kovar is shown in, in this browser. Choosing reloads the page. */
export function LanguageCard() {
  const [choice, choose] = useLanguage()
  const browser = LANGUAGES.find((l) => l.code === browserLanguage)?.name ?? browserLanguage
  return (
    <Card title={t('settings.languageCard.language')} meta={t('settings.settingsView.thisBrowser')}>
      <div className="row between wrap g12">
        <span className="small muted">{t('settings.languageCard.followTheBrowser')}</span>
        <Select<LanguageChoice>
          ariaLabel={t('settings.languageCard.language')}
          value={choice}
          onChange={choose}
          options={[
            { value: 'auto', label: t('settings.languageCard.browser', { language: browser }) },
            ...LANGUAGES.map((l) => ({ value: l.code, label: l.name, text: `${l.name} ${l.code}` })),
          ]}
        />
      </div>
    </Card>
  )
}
