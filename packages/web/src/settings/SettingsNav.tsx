import { Link } from 'react-router'

import { PageColumn } from '../components/PageColumn'
import type { SettingsGroup, SettingsSection } from '../helpers/settingsSections'
import { wsUrl } from '../helpers/urls'
import { t } from '../i18n/t'
import { GROUP_TEXT, SECTION_TEXT } from './sectionText'

/** The settings menu, in groups: a column beside the page, a row of tabs on a phone. */
export function SettingsNav({
  ws,
  current,
  menu,
  className = '',
}: {
  ws: string
  /** Undefined: none open (the phone's list). */
  current: SettingsSection | undefined
  menu: ReadonlyArray<{ group: SettingsGroup; sections: readonly SettingsSection[] }>
  /** `settings-index`: the phone's list of sections, a page of its own. */
  className?: string
}) {
  return (
    <PageColumn as="nav" label={t('common.settings')} className={`settings-nav ${className}`}>
      {menu.map((g) => (
        <div key={g.group} className="settings-nav-group" role="group" aria-label={GROUP_TEXT[g.group]}>
          <span className="settings-nav-head" aria-hidden="true">
            {GROUP_TEXT[g.group]}
          </span>
          {g.sections.map((id) => (
            <Link
              key={id}
              to={wsUrl(ws, `settings/${id}`)}
              className={`settings-nav-item${id === current ? ' on' : ''}`}
              aria-current={id === current ? 'page' : undefined}
            >
              {SECTION_TEXT[id].label}
            </Link>
          ))}
        </div>
      ))}
    </PageColumn>
  )
}
