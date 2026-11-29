import { useState } from 'react'

import { Button } from '../components/Button'
import { t } from '../i18n/t'
import { IconPlus } from '../icons'
import type { StudioData } from '../types/studio'
import { ChannelEditor } from './ChannelEditor'

/** The studio's channels: one audience each, in one language, on one or more platforms. */
export function ChannelsSettings({ ws, studio }: { ws: string; studio: StudioData }) {
  const [adding, setAdding] = useState(false)
  return (
    <section className="col g12">
      <p className="small muted">{t('studio.channelsSettings.aChannelIsOne')}</p>
      {studio.channels.map((c) => (
        <ChannelEditor key={`${c.id}:${JSON.stringify(c)}`} ws={ws} channel={c} />
      ))}
      {adding ? (
        <ChannelEditor ws={ws} onDone={() => setAdding(false)} />
      ) : (
        <Button className="self-start" onClick={() => setAdding(true)}>
          <IconPlus size={13} />
          {t('studio.channelsSettings.addAChannel')}
        </Button>
      )}
    </section>
  )
}
