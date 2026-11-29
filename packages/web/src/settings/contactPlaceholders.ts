import { t } from '../i18n/t'

/** The placeholders an email to a contact fills in (the api's mail/outbox.ts), and what each stands for. */
export const CONTACT_PLACEHOLDERS: Array<{ key: string; means: string }> = [
  { key: 'first_name', means: t('settings.contactPlaceholders.firstName') },
  { key: 'name', means: t('settings.contactPlaceholders.name') },
  { key: 'company', means: t('settings.contactPlaceholders.company') },
  { key: 'email', means: t('settings.contactPlaceholders.email') },
  { key: 'org', means: t('settings.contactPlaceholders.org') },
  { key: 'sender', means: t('settings.contactPlaceholders.sender') },
  { key: 'link', means: t('settings.contactPlaceholders.link') },
]
