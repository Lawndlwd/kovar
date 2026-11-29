import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { useConfirm } from '../components/Dialog'
import { Field } from '../components/Field'
import { IconButton } from '../components/IconButton'
import { Select } from '../components/Select'
import { TextArea } from '../components/TextArea'
import { TextInput } from '../components/TextInput'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import { IconPlus, IconTrash } from '../icons'
import type { Channel, Series, SeriesInput } from '../types/studio'

const NO_CHANNEL = '-'
const KEY = /^[A-Z][A-Z0-9]{0,7}$/

const inputOf = (s: Series): SeriesInput => ({
  key: s.key,
  name: s.name,
  format: s.format,
  channelId: s.channelId,
  pages: s.pages,
})

/**
 * A series: its key (BIX → BIX-1, BIX-2…), name, format, channel, and the pages a new piece starts
 * with ({title} becomes the piece's title). A new one (no `series`) is added.
 */
export function SeriesEditor({
  ws,
  series,
  channels,
  onDone,
}: {
  ws: string
  series?: Series
  channels: Channel[]
  onDone?: () => void
}) {
  const [value, setValue] = useState<SeriesInput>(
    series
      ? inputOf(series)
      : {
          key: '',
          name: '',
          format: '',
          channelId: channels[0]?.id ?? null,
          pages: [{ name: t('studio.seriesEditor.brief'), body: t('helpers.studio.templates.draft') }],
        },
  )
  const write = useStudioWrite(ws)
  const confirm = useConfirm()
  const pages = value.pages ?? []
  const set = (patch: Partial<SeriesInput>) => setValue({ ...value, ...patch })
  const setPage = (i: number, patch: Partial<{ name: string; body: string }>) =>
    set({ pages: pages.map((p, j) => (j === i ? { ...p, ...patch } : p)) })
  const valid = KEY.test(value.key) && value.name.trim() !== '' && pages.every((p) => p.name.trim())
  const changed = !series || JSON.stringify(inputOf(series)) !== JSON.stringify(value)

  const save = async () => {
    const done = await write.run(() => (series ? api.updateSeries(ws, series.id, value) : api.addSeries(ws, value)))
    if (done) onDone?.()
  }
  const remove = async () => {
    if (!series) return
    const ok = await confirm({
      title: t('studio.seriesEditor.removeTheSeriesName', { name: series.name }),
      body: t('studio.seriesEditor.onlyASeriesWithout'),
      confirmLabel: t('studio.seriesEditor.removeSeries'),
      destructive: true,
    })
    if (ok)
      await write.run(async () => {
        await api.removeSeries(ws, series.id)
        return true
      })
  }

  return (
    <div className="studio-box col g12">
      <div className="row g12 wrap studio-fields">
        <Field label={t('common.name')} style={{ flex: '2 1 180px' }}>
          <TextInput value={value.name} onChange={(e) => set({ name: e.target.value })} dir="auto" />
        </Field>
        <Field
          label={t('studio.seriesEditor.key')}
          help={t('studio.seriesEditor.piecesExample', { key: value.key || t('studio.seriesEditor.keyPlaceholder') })}
          style={{ flex: '1 1 110px' }}
        >
          <TextInput
            mono
            value={value.key}
            invalid={value.key !== '' && !KEY.test(value.key)}
            onChange={(e) => set({ key: e.target.value.toUpperCase() })}
          />
        </Field>
        <Field
          label={t('common.format')}
          help={t('studio.seriesEditor.videoCarouselAudio')}
          style={{ flex: '1 1 120px' }}
        >
          <TextInput value={value.format ?? ''} onChange={(e) => set({ format: e.target.value })} />
        </Field>
        <div className="field" style={{ flex: '1 1 150px' }}>
          <span className="flabel">{t('common.channel')}</span>
          <Select
            ariaLabel={t('common.channel')}
            value={value.channelId ?? NO_CHANNEL}
            onChange={(v) => set({ channelId: v === NO_CHANNEL ? null : v })}
            options={[
              ...channels.map((c) => ({ value: c.id, label: c.name, text: c.name })),
              { value: NO_CHANNEL, label: t('common.noChannel') },
            ]}
          />
        </div>
      </div>
      <div className="col g8">
        <span className="flabel">{t('studio.seriesEditor.aNewPieceStarts')}</span>
        {pages.map((p, i) => (
          // oxlint-disable-next-line react/no-array-index-key -- template pages have no id; their names are being typed
          <div key={i} className="col g6 studio-template">
            <span className="row g8">
              <TextInput
                compact
                aria-label={t('studio.seriesEditor.pageName')}
                value={p.name}
                onChange={(e) => setPage(i, { name: e.target.value })}
                style={{ flex: '1 1 auto' }}
              />
              {pages.length > 1 && (
                <IconButton
                  small
                  label={t('studio.seriesEditor.removeThePageName', { name: p.name })}
                  onClick={() => set({ pages: pages.filter((_, j) => j !== i) })}
                >
                  <IconTrash size={12} />
                </IconButton>
              )}
            </span>
            <TextArea
              mono
              autoGrow={10}
              aria-label={t('studio.seriesEditor.nameTemplate', { name: p.name })}
              value={p.body}
              onChange={(e) => setPage(i, { body: e.target.value })}
              placeholder={t('studio.seriesEditor.markdownTitleBecomesThe')}
            />
          </div>
        ))}
        {pages.length < 12 && (
          <Button size="sm" className="self-start" onClick={() => set({ pages: [...pages, { name: '', body: '' }] })}>
            <IconPlus size={12} />
            {t('studio.seriesEditor.page')}
          </Button>
        )}
      </div>
      <span className="row g8">
        {series && (
          <Button size="sm" variant="destroy" onClick={() => void remove()}>
            {t('common.remove')}
          </Button>
        )}
        <span className="grow" />
        {onDone && !series && (
          <Button size="sm" onClick={onDone}>
            {t('common.cancel')}
          </Button>
        )}
        <Button size="sm" variant="primary" busy={write.busy} disabled={!valid || !changed} onClick={() => void save()}>
          {series ? t('common.save') : t('studio.seriesEditor.addSeries')}
        </Button>
      </span>
    </div>
  )
}
