import { useState } from 'react'
import { Link, useParams } from 'react-router'

import { Button } from '../components/Button'
import { Page } from '../components/Page'
import { PageBar } from '../components/PageBar'
import { PageBody } from '../components/PageBody'
import { PageColumn } from '../components/PageColumn'
import { canDo } from '../helpers/studio'
import { wsUrl } from '../helpers/urls'
import { t, language } from '../i18n/t'
import { IconPlus } from '../icons'
import type { StudioData } from '../types/studio'
import { AgentsSettings } from './AgentsSettings'
import { ChannelsSettings } from './ChannelsSettings'
import { ConnectionsSettings } from './ConnectionsSettings'
import { MembersSettings } from './MembersSettings'
import { PipelineSettings } from './PipelineSettings'
import { RolesSettings } from './RolesSettings'
import { SeriesSettings } from './SeriesSettings'
import { StorageInfo } from './StorageInfo'
import { StudioInvite } from './StudioInvite'
import { StudioNameForm } from './StudioNameForm'

const TABS = [
  {
    id: 'studio',
    label: t('studio.studioSettings.studio'),
    title: t('common.studio'),
    lede: t('studio.studioSettings.itsNameAndWhere'),
  },
  {
    id: 'channels',
    label: t('studio.studioSettings.channels'),
    title: t('studio.studioSettings.channels2'),
    lede: t('studio.studioSettings.whereTheStudioPosts'),
  },
  {
    id: 'pipeline',
    label: t('common.pipeline'),
    title: t('studio.studioSettings.pipeline'),
    lede: t('studio.studioSettings.theStagesEveryPiece'),
  },
  {
    id: 'series',
    label: t('studio.studioSettings.seriesFormats'),
    title: t('studio.studioSettings.seriesFormats2'),
    lede: t('studio.studioSettings.aSeriesIsA'),
  },
  {
    id: 'members',
    label: t('studio.studioSettings.members'),
    title: t('studio.studioSettings.members2'),
    lede: t('studio.studioSettings.peopleSignInWith'),
  },
  {
    id: 'roles',
    label: t('studio.studioSettings.roles'),
    title: t('studio.studioSettings.rolesPermissions'),
    lede: t('studio.studioSettings.whatEachRoleMay'),
  },
  {
    id: 'connections',
    label: t('studio.studioSettings.connections'),
    title: t('studio.studioSettings.connections2'),
    lede: t('studio.studioSettings.whereRealNumbersFiles'),
  },
  {
    id: 'storage',
    label: t('studio.studioSettings.storage'),
    title: t('studio.studioSettings.storage2'),
    lede: t('studio.studioSettings.whereTheStudioS'),
  },
] as const

type Tab = (typeof TABS)[number]['id']

const tabOf = (v: string | undefined): Tab => TABS.find((tab) => tab.id === v)?.id ?? 'studio'

/** The studio's settings, one tab at a time from the list on the left; each saved on its own. */
export function StudioSettings({ ws, studio }: { ws: string; studio: StudioData }) {
  const on = tabOf(useParams().tab)
  const tab = TABS.find((item) => item.id === on) ?? TABS[0]
  const [inviting, setInviting] = useState(false)
  return (
    <Page
      bar={
        <PageBar
          path={[studio.studio.name.toLocaleUpperCase(language), t('studio.studioSettings.settings'), tab.label]}
          title={tab.title}
          sub={tab.lede}
        >
          {on === 'members' && canDo(studio.me.role, 'members') && (
            <Button variant="primary" onClick={() => setInviting(true)}>
              <IconPlus size={13} />
              {t('studio.studioSettings.invite')}
            </Button>
          )}
        </PageBar>
      }
    >
      <PageBody columns className="set-layout">
        <PageColumn as="nav" label={t('common.settings')} className="set-nav">
          {TABS.map((item) => (
            <Link
              key={item.id}
              to={wsUrl(ws, `studio/settings/${item.id}`)}
              className={`set-tab${item.id === on ? ' on' : ''}`}
              aria-current={item.id === on ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </PageColumn>
        <PageColumn className="set-body">
          {on === 'studio' && <StudioNameForm key={studio.studio.name} ws={ws} name={studio.studio.name} />}
          {on === 'channels' && <ChannelsSettings ws={ws} studio={studio} />}
          {on === 'pipeline' && <PipelineSettings key={JSON.stringify(studio.stages)} ws={ws} stages={studio.stages} />}
          {on === 'series' && <SeriesSettings ws={ws} studio={studio} />}
          {(on === 'storage' || on === 'studio') && <StorageInfo />}
          {on === 'members' && canDo(studio.me.role, 'members') && <MembersSettings ws={ws} studio={studio} />}
          {on === 'members' && !canDo(studio.me.role, 'members') && (
            <p className="small muted">{t('studio.studioSettings.onlyTheStudioS')}</p>
          )}
          {on === 'members' && (
            <>
              <div className="set-head">
                <h2 className="set-h2">{t('studio.studioSettings.agents')}</h2>
                <span className="set-lede">{t('studio.studioSettings.aiThatWorksIn')}</span>
              </div>
              <AgentsSettings ws={ws} />
            </>
          )}
          {on === 'roles' && <RolesSettings studio={studio} />}
          {on === 'connections' && <ConnectionsSettings ws={ws} studio={studio} />}
        </PageColumn>
      </PageBody>
      {inviting && <StudioInvite ws={ws} studio={studio} onClose={() => setInviting(false)} />}
    </Page>
  )
}
