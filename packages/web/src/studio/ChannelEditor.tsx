import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { useConfirm } from '../components/Dialog'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import type { Channel, ChannelInput } from '../types/studio'
import { ChannelForm } from './ChannelForm'

const inputOf = (c: Channel): ChannelInput => ({
  name: c.name,
  dir: c.dir,
  counter: c.counter,
  perDayMin: c.perDayMin,
  perDayMax: c.perDayMax,
  platforms: c.platforms,
  about: c.about,
  audience: c.audience,
  language: c.language,
  voice: c.voice,
  pillars: c.pillars,
})

/** A channel's settings, saved with Save; a new one (no `channel`) is added. */
export function ChannelEditor({ ws, channel, onDone }: { ws: string; channel?: Channel; onDone?: () => void }) {
  const [value, setValue] = useState<ChannelInput>(
    channel ? inputOf(channel) : { name: '', dir: 'ltr', counter: null, platforms: ['youtube'], about: '' },
  )
  const write = useStudioWrite(ws)
  const confirm = useConfirm()
  const valid =
    value.name.trim() !== '' &&
    value.platforms.length > 0 &&
    (!value.counter || value.counter.includes('{n}')) &&
    !!value.about?.trim()
  const changed = !channel || JSON.stringify(inputOf(channel)) !== JSON.stringify(value)

  const save = async () => {
    const done = await write.run(() => (channel ? api.updateChannel(ws, channel.id, value) : api.addChannel(ws, value)))
    if (done) onDone?.()
  }
  const remove = async () => {
    if (!channel) return
    const ok = await confirm({
      title: t('studio.channelEditor.removeTheChannelName', { name: channel.name }),
      body: t('studio.channelEditor.itsPiecesStayWithout'),
      confirmLabel: t('studio.channelEditor.removeChannel'),
      destructive: true,
    })
    if (ok)
      await write.run(async () => {
        await api.removeChannel(ws, channel.id)
        return true
      })
  }

  return (
    <div className="studio-box col g12">
      <ChannelForm value={value} onChange={setValue} next={channel?.nextNumber ?? 1} />
      <span className="row g8">
        {channel && (
          <Button size="sm" variant="destroy" onClick={() => void remove()}>
            {t('common.remove')}
          </Button>
        )}
        <span className="grow" />
        {onDone && !channel && (
          <Button size="sm" onClick={onDone}>
            {t('common.cancel')}
          </Button>
        )}
        <Button size="sm" variant="primary" busy={write.busy} disabled={!valid || !changed} onClick={() => void save()}>
          {channel ? t('common.save') : t('studio.channelEditor.addChannel')}
        </Button>
      </span>
    </div>
  )
}
