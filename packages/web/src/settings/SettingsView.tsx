import { useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router'

import { Button } from '../components/Button'
import { Loading } from '../components/Loading'
import { Page } from '../components/Page'
import { PageBar } from '../components/PageBar'
import { PageBody } from '../components/PageBody'
import { PageColumn } from '../components/PageColumn'
import { FEATURES } from '../helpers/features'
import { landingSection, sectionFrom, settingsMenu, type SettingsAccess } from '../helpers/settingsSections'
import { canDo } from '../helpers/studio'
import { wsUrl } from '../helpers/urls'
import { useNarrow } from '../hooks/useNarrow'
import { useSettingsPanel } from '../hooks/useSettingsPanel'
import { useStudio } from '../hooks/useStudio'
import { useCurrentUser } from '../hooks/useUsers'
import { t, language } from '../i18n/t'
import { IconChevDown, IconPlus } from '../icons'
import { StudioInvite } from '../studio/StudioInvite'
import { SECTION_TEXT } from './sectionText'
import { SettingsNav } from './SettingsNav'
import { SettingsSectionBody } from './SettingsSectionBody'

/**
 * Settings, all on one page: your own (how kovar looks, your sign-in), the studio's (for those who
 * run it), the team, and the server's (for the owner). One section at a time: /w/:ws/settings/:section.
 */
export function SettingsView() {
  const { ws = '', section } = useParams()
  const { search } = useLocation()
  const me = useCurrentUser()
  const studioQuery = useStudio(ws)
  const studio = studioQuery.data ?? undefined
  const [inviting, setInviting] = useState(false)
  const access: SettingsAccess = {
    configureStudio: !!studio && canDo(studio.me.role, 'configure'),
    owner: me?.role === 'owner',
    ai: FEATURES.ai,
  }
  const menu = settingsMenu(access)
  const asked = sectionFrom(section)
  const current = asked !== undefined && menu.some((g) => g.sections.includes(asked)) ? asked : undefined
  const side = useSettingsPanel(current ?? 'general', ws)
  // A phone opens Settings on the list of sections, and a section with a way back to it.
  const narrow = useNarrow()
  // Who may see the studio's sections is known once the studio is read.
  if (studioQuery.isLoading) return <Loading />
  // /settings, an old name (members, team…), or a section that isn't yours: where it belongs.
  if (!current && narrow && section === undefined)
    return (
      <Page
        bar={
          <PageBar
            path={[(studio?.studio.name ?? ws).toLocaleUpperCase(language), t('settings.settingsView.settings')]}
            title={t('common.settings')}
          />
        }
      >
        <PageBody>
          <SettingsNav ws={ws} current={undefined} menu={menu} className="settings-index" />
        </PageBody>
      </Page>
    )
  if (!current) return <Navigate to={`${wsUrl(ws, `settings/${landingSection(access)}`)}${search}`} replace />
  if (current !== section) return <Navigate to={`${wsUrl(ws, `settings/${current}`)}${search}`} replace />

  const text = SECTION_TEXT[current]
  const canInvite = current === 'people' && !!studio && canDo(studio.me.role, 'members')
  return (
    <Page
      bar={
        <PageBar
          path={
            narrow
              ? [
                  <Link key="back" className="pagebar-link pagebar-back" to={wsUrl(ws, 'settings')}>
                    <IconChevDown size={14} className="ic-dir" style={{ rotate: '90deg' }} />
                    {t('settings.settingsView.settings')}
                  </Link>,
                  text.label.toLocaleUpperCase(language),
                ]
              : [
                  (studio?.studio.name ?? ws).toLocaleUpperCase(language),
                  t('settings.settingsView.settings'),
                  text.label.toLocaleUpperCase(language),
                ]
          }
          title={text.label}
          sub={text.lede}
        >
          {canInvite && (
            <Button variant="primary" onClick={() => setInviting(true)}>
              <IconPlus size={13} />
              {t('settings.settingsView.invite')}
            </Button>
          )}
        </PageBar>
      }
      panel={side.panel}
    >
      <PageBody columns className="settings-layout">
        {!narrow && <SettingsNav ws={ws} current={current} menu={menu} />}
        <PageColumn className="settings-body col g24">
          <SettingsSectionBody id={current} ws={ws} studio={studio} owner={access.owner} onOpen={side.open} />
        </PageColumn>
      </PageBody>
      {inviting && studio && <StudioInvite ws={ws} studio={studio} onClose={() => setInviting(false)} />}
    </Page>
  )
}
