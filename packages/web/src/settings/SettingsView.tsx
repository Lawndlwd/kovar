import type { ReactNode } from 'react'
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router'

import { ButtonLink } from '../components/ButtonLink'
import { Card } from '../components/Card'
import { Page } from '../components/Page'
import { PageBar } from '../components/PageBar'
import { PageBody } from '../components/PageBody'
import { PageColumn } from '../components/PageColumn'
import { Segmented } from '../components/Segmented'
import { FEATURES } from '../helpers/features'
import { wsUrl } from '../helpers/urls'
import { useMail } from '../hooks/useMail'
import { useCurrentUser } from '../hooks/useUsers'
import { t, language } from '../i18n/t'
import { useShell } from '../shell/ShellContext'
import type { Theme } from '../types/shell'
import { ChatAppearance } from './ChatAppearance'
import { LanguageCard } from './LanguageCard'
import { MailSection } from './MailSection'
import { MailTemplatePanel } from './MailTemplatePanel'
import { OrgCard } from './OrgCard'
import { SecurityPanel } from './SecurityPanel'
import { SettingsNav } from './SettingsNav'
import { UsersPanel } from './UsersPanel'

type SectionId = 'general' | 'team' | 'mail' | 'security' | 'ai'

type Section = { id: SectionId; label: string; lede: string; ownerOnly?: boolean }

const SECTIONS: Section[] = [
  { id: 'general', label: t('settings.settingsView.general'), lede: t('settings.settingsView.howKovarLooksIn') },
  { id: 'team', label: t('settings.settingsView.team'), lede: t('settings.settingsView.whoIsInThe') },
  {
    id: 'mail',
    label: t('settings.settingsView.mail'),
    lede: t('settings.settingsView.howKovarSendsEmail'),
    ownerOnly: true,
  },
  {
    id: 'security',
    label: t('settings.settingsView.security'),
    lede: t('settings.settingsView.yourPasskeysRecoveryCodes'),
  },
  ...(FEATURES.ai ? [{ id: 'ai' as const, label: t('common.ai'), lede: t('settings.settingsView.howTheAiIs') }] : []),
]

/** Settings, one section per page: /w/:ws/settings/:section. */
export function SettingsView() {
  const { ws = '', section = '' } = useParams()
  const { search } = useLocation()
  const [params, setParams] = useSearchParams()
  const me = useCurrentUser()
  const sections = SECTIONS.filter((s) => !s.ownerOnly || me?.role === 'owner')
  const current = sections.find((s) => s.id === section)
  // Settings › Mail opens an email's template beside the page (?template=invite).
  const openKind = current?.id === 'mail' ? params.get('template') : null
  const openTemplate = useMail(openKind !== null).settings.data?.templates.find(
    (template) => template.kind === openKind,
  )
  // /settings, or a section that doesn't exist (or isn't yours), opens the first one.
  if (!current) return <Navigate to={`${wsUrl(ws, `settings/${sections[0]?.id ?? 'general'}`)}${search}`} replace />

  return (
    <Page
      bar={
        <PageBar
          path={[
            ws.toLocaleUpperCase(language),
            t('settings.settingsView.settings'),
            current.label.toLocaleUpperCase(language),
          ]}
          title={current.label}
          sub={current.lede}
        />
      }
      panel={
        openTemplate ? (
          <MailTemplatePanel key={openTemplate.kind} template={openTemplate} onClose={() => setParams({})} />
        ) : undefined
      }
    >
      <PageBody columns className="settings-layout">
        <SettingsNav ws={ws} current={current.id} sections={sections} />
        <PageColumn className="settings-body col g24">
          <SectionBody
            id={current.id}
            ws={ws}
            owner={me?.role === 'owner'}
            onOpenTemplate={(kind) => setParams({ template: kind })}
          />
        </PageColumn>
      </PageBody>
    </Page>
  )
}

function SectionBody({
  id,
  ws,
  owner,
  onOpenTemplate,
}: {
  id: SectionId
  ws: string
  owner: boolean
  onOpenTemplate: (kind: string) => void
}): ReactNode {
  switch (id) {
    case 'general':
      return <GeneralSection />
    case 'team':
      return (
        <>
          <OrgCard canEdit={owner} />
          <UsersPanel />
        </>
      )
    case 'mail':
      return <MailSection onOpen={onOpenTemplate} />
    case 'security':
      return <SecurityPanel />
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
  }
}

function GeneralSection() {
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
      <ChatAppearance />
    </>
  )
}
