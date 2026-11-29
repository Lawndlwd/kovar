import { useState } from 'react'

import { Button } from '../components/Button'
import { Tag } from '../components/Tag'
import { TextButton } from '../components/TextButton'
import { t, language } from '../i18n/t'
import { IconPlus } from '../icons'
import type { StudioData } from '../types/studio'
import { SeriesEditor } from './SeriesEditor'

/**
 * The studio's series as cards: name and format, channel and key, the pages a new piece starts with.
 * [Edit] opens a card's editor in its place; "Add a series" adds one.
 */
export function SeriesSettings({ ws, studio }: { ws: string; studio: StudioData }) {
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  return (
    <section className="col g12">
      <div className="set-cards">
        {studio.series.map((s) =>
          editing === s.id ? (
            <div key={s.id} className="set-card-wide">
              <SeriesEditor
                key={`${s.id}:${JSON.stringify(s)}`}
                ws={ws}
                series={s}
                channels={studio.channels}
                onDone={() => setEditing(null)}
              />
            </div>
          ) : (
            <section key={s.id} className="set-card">
              <span className="row g8">
                <b className="set-card-n grow" dir="auto">
                  {s.name}
                </b>
                <Tag of={s.format}>{s.format.toLocaleUpperCase(language)}</Tag>
              </span>
              <span className="dash-mono">
                {t('studio.seriesSettings.channelKey', {
                  channel: (
                    studio.channels.find((c) => c.id === s.channelId)?.name ?? t('studio.seriesSettings.anyChannel')
                  ).toLocaleUpperCase(language),
                  key: s.key,
                })}
              </span>
              <span className="set-card-l">
                <span className="muted">{t('studio.seriesSettings.startsWith')}</span>
                {s.pages.length
                  ? s.pages.map((p) => p.name.toLocaleUpperCase(language)).join(', ')
                  : t('studio.seriesSettings.brief')}
              </span>
              <TextButton className="set-card-edit" onClick={() => setEditing(s.id)}>
                {t('studio.seriesSettings.edit')}
              </TextButton>
            </section>
          ),
        )}
      </div>
      {adding ? (
        <SeriesEditor ws={ws} channels={studio.channels} onDone={() => setAdding(false)} />
      ) : (
        <Button className="self-start" onClick={() => setAdding(true)}>
          <IconPlus size={13} />
          {t('studio.seriesSettings.addASeries')}
        </Button>
      )}
    </section>
  )
}
