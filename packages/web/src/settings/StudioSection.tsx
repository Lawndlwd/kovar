import type { ReactNode } from 'react'

import type { SettingsSection } from '../helpers/settingsSections'
import { t } from '../i18n/t'
import { AgentsSettings } from '../studio/AgentsSettings'
import { ChannelsSettings } from '../studio/ChannelsSettings'
import { ConnectionsSettings } from '../studio/ConnectionsSettings'
import { PipelineSettings } from '../studio/PipelineSettings'
import { SeriesSettings } from '../studio/SeriesSettings'
import { StorageInfo } from '../studio/StorageInfo'
import { StudioConnections } from '../studio/StudioConnections'
import { StudioNameForm } from '../studio/StudioNameForm'
import type { StudioData } from '../types/studio'
import { SettingsSubhead } from './SettingsSubhead'

/** A studio settings section: its name, channels, pipeline, series, agents and connections, storage. */
export function StudioSection({
  id,
  ws,
  studio,
}: {
  id: Extract<SettingsSection, 'studio' | 'channels' | 'pipeline' | 'series' | 'agents' | 'storage'>
  ws: string
  studio: StudioData
}): ReactNode {
  switch (id) {
    case 'studio':
      return (
        <>
          <StudioNameForm key={studio.studio.name} ws={ws} name={studio.studio.name} />
          <StorageInfo />
        </>
      )
    case 'channels':
      return <ChannelsSettings ws={ws} studio={studio} />
    case 'pipeline':
      return <PipelineSettings key={JSON.stringify(studio.stages)} ws={ws} stages={studio.stages} />
    case 'series':
      return <SeriesSettings ws={ws} studio={studio} />
    case 'agents':
      return (
        <>
          <AgentsSettings ws={ws} />
          <SettingsSubhead
            title={t('settings.settingsSectionBody.signedInAgents')}
            lede={t('settings.settingsSectionBody.signedInAgentsLede')}
          />
          <StudioConnections ws={ws} />
          <SettingsSubhead
            title={t('settings.settingsSectionBody.connections')}
            lede={t('settings.settingsSectionBody.connectionsLede')}
          />
          <ConnectionsSettings ws={ws} studio={studio} />
        </>
      )
    case 'storage':
      return <StorageInfo />
  }
}
