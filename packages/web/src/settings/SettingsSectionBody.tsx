import type { ReactNode } from 'react'

import { ButtonLink } from '../components/ButtonLink'
import { Card } from '../components/Card'
import type { SettingsSection } from '../helpers/settingsSections'
import { canDo } from '../helpers/studio'
import { wsUrl } from '../helpers/urls'
import { t } from '../i18n/t'
import { MembersSettings } from '../studio/MembersSettings'
import { RolesSettings } from '../studio/RolesSettings'
import type { StudioData } from '../types/studio'
import { AgentConnectionsCard } from './AgentConnectionsCard'
import { ContactsSection } from './ContactsSection'
import { EmailsSection } from './EmailsSection'
import { GeneralSection } from './GeneralSection'
import { MailSection } from './MailSection'
import { OrgCard } from './OrgCard'
import { SecurityPanel } from './SecurityPanel'
import { SettingsSubhead } from './SettingsSubhead'
import { StudioSection } from './StudioSection'
import { UsersPanel } from './UsersPanel'

/** One settings section's content. Studio sections are only in the menu when there's a studio. */
export function SettingsSectionBody({
  id,
  ws,
  studio,
  owner,
  onOpen,
}: {
  id: SettingsSection
  ws: string
  studio: StudioData | undefined
  owner: boolean
  /** Opens something beside the section (see useSettingsPanel). */
  onOpen: (params: Record<string, string>) => void
}): ReactNode {
  switch (id) {
    case 'general':
      return <GeneralSection />
    case 'security':
      return (
        <>
          <SecurityPanel />
          <AgentConnectionsCard />
        </>
      )
    case 'people':
      return (
        <>
          <OrgCard canEdit={owner} />
          <UsersPanel />
          {studio && canDo(studio.me.role, 'configure') && (
            <>
              <SettingsSubhead
                title={t('settings.settingsSectionBody.studioMembers')}
                lede={t('settings.settingsSectionBody.studioMembersLede')}
              />
              {canDo(studio.me.role, 'members') ? (
                <MembersSettings ws={ws} studio={studio} />
              ) : (
                <p className="small muted">{t('settings.settingsSectionBody.onlyOwnersAddMembers')}</p>
              )}
              <SettingsSubhead
                title={t('settings.settingsSectionBody.roles')}
                lede={t('settings.settingsSectionBody.rolesLede')}
              />
              <RolesSettings studio={studio} />
            </>
          )}
        </>
      )
    case 'mail':
      return <MailSection onOpen={(kind) => onOpen({ template: kind })} />
    case 'ai':
      return (
        <Card title={t('settings.settingsView.aiServer')} meta={t('settings.settingsView.opencodeJsonAgentsCommands')}>
          <div className="row between wrap g12">
            <span className="small muted">{t('settings.settingsView.theConfigEveryChat')}</span>
            <ButtonLink size="sm" to={wsUrl(ws, 'opencode')}>
              {t('settings.settingsView.openOpencode')}
            </ButtonLink>
          </div>
        </Card>
      )
    case 'contacts':
      return <ContactsSection ws={ws} onOpen={onOpen} />
    case 'emails':
      return <EmailsSection ws={ws} owner={owner} onOpen={onOpen} />
    case 'studio':
    case 'channels':
    case 'pipeline':
    case 'series':
    case 'agents':
    case 'storage':
      return studio ? <StudioSection id={id} ws={ws} studio={studio} /> : null
  }
}
