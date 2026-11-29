import { Link } from 'react-router'

import { PageColumn } from '../components/PageColumn'
import { wsUrl } from '../helpers/urls'
import { t } from '../i18n/t'

/** The settings menu: a column beside the page, a row of tabs on a phone. */
export function SettingsNav({
  ws,
  current,
  sections,
}: {
  ws: string
  current: string
  sections: Array<{ id: string; label: string }>
}) {
  return (
    <PageColumn as="nav" label={t('common.settings')} className="settings-nav">
      {sections.map((s) => (
        <Link
          key={s.id}
          to={wsUrl(ws, `settings/${s.id}`)}
          className={`settings-nav-item${s.id === current ? ' on' : ''}`}
          aria-current={s.id === current ? 'page' : undefined}
        >
          {s.label}
        </Link>
      ))}
    </PageColumn>
  )
}
