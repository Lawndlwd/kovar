import type { SettingsGroup, SettingsSection } from '../helpers/settingsSections'
import { t } from '../i18n/t'

/** Each settings section's name (the menu, the page title) and the line under the title. */
export const SECTION_TEXT: Record<SettingsSection, { label: string; lede: string }> = {
  general: { label: t('settings.sectionText.general'), lede: t('settings.sectionText.generalLede') },
  security: { label: t('settings.sectionText.security'), lede: t('settings.sectionText.securityLede') },
  studio: { label: t('settings.sectionText.studio'), lede: t('settings.sectionText.studioLede') },
  channels: { label: t('settings.sectionText.channels'), lede: t('settings.sectionText.channelsLede') },
  pipeline: { label: t('settings.sectionText.pipeline'), lede: t('settings.sectionText.pipelineLede') },
  series: { label: t('settings.sectionText.series'), lede: t('settings.sectionText.seriesLede') },
  contacts: { label: t('settings.sectionText.contacts'), lede: t('settings.sectionText.contactsLede') },
  emails: { label: t('settings.sectionText.emails'), lede: t('settings.sectionText.emailsLede') },
  agents: { label: t('settings.sectionText.agents'), lede: t('settings.sectionText.agentsLede') },
  storage: { label: t('settings.sectionText.storage'), lede: t('settings.sectionText.storageLede') },
  people: { label: t('settings.sectionText.people'), lede: t('settings.sectionText.peopleLede') },
  mail: { label: t('settings.sectionText.mail'), lede: t('settings.sectionText.mailLede') },
  ai: { label: t('common.ai'), lede: t('settings.sectionText.aiLede') },
}

/** The menu's group headings. */
export const GROUP_TEXT: Record<SettingsGroup, string> = {
  you: t('settings.sectionText.groupYou'),
  studio: t('settings.sectionText.groupStudio'),
  team: t('settings.sectionText.groupTeam'),
  server: t('settings.sectionText.groupServer'),
}
