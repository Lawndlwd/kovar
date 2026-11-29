import { Suspense, useRef, useState } from 'react'
import { Link } from 'react-router'

import { api } from '../api'
import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import { LazyMarkdownEditor } from '../components/LazyMarkdownEditor'
import { Select } from '../components/Select'
import { TextInput } from '../components/TextInput'
import { ymd } from '../helpers/dates'
import { formatLabel, mentionPeople, sameTitle, stageNameOf } from '../helpers/studio'
import { currentSprint } from '../helpers/studioPlan'
import { focusOnOpen } from '../helpers/touch'
import { wsUrl } from '../helpers/urls'
import { useNow } from '../hooks/useNow'
import { usePanelEscape } from '../hooks/usePanelEscape'
import { usePieces } from '../hooks/usePieces'
import { useSprints } from '../hooks/useSprints'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t, language } from '../i18n/t'
import { IconCross } from '../icons'
import type { StudioData } from '../types/studio'

const NO_CHANNEL = '-'
const NO_SPRINT = '-'

/**
 * A new piece, in a side panel as the design draws it: its title (a title its series already has is
 * refused, with a link to that piece), the text that goes on top of its first page (with @mentions,
 * which tell those people), its series as cards, its channel and sprint, and the pages it starts with.
 * It starts in the Idea stage, or in the stage and channel it was added under (the board's "+ Add").
 */
export function NewPiecePanel({
  ws,
  studio,
  stageId,
  channelId: startChannel,
  onCreated,
  onClose,
}: {
  ws: string
  studio: StudioData
  stageId?: string
  channelId?: string | null
  onCreated: (id: string) => void
  onClose: () => void
}) {
  const [seriesId, setSeriesId] = useState(studio.series[0]?.id ?? '')
  const series = studio.series.find((s) => s.id === seriesId)
  const [channel, setChannel] = useState<string | null>(
    startChannel === undefined ? null : (startChannel ?? NO_CHANNEL),
  )
  const channelId = channel ?? series?.channelId ?? NO_CHANNEL
  const [title, setTitle] = useState('')
  const [sprint, setSprint] = useState<string | null>(null)
  const description = useRef('')
  const write = useStudioWrite(ws)
  const pieces = usePieces(ws).data ?? []
  const today = ymd(useNow(60_000))
  const sprints = (useSprints(ws).data ?? []).filter((x) => x.ends >= today)
  const sprintId = sprint ?? currentSprint(sprints, today)?.id ?? NO_SPRINT
  const taken = sameTitle(pieces, seriesId, title)
  const channelName = (id: string | null) => studio.channels.find((c) => c.id === id)?.name

  const create = async () => {
    if (!title.trim() || !seriesId || taken || write.busy) return
    const made = await write.run(() =>
      api.createPiece(ws, {
        seriesId,
        title: title.trim(),
        channelId: channelId === NO_CHANNEL ? null : channelId,
        ...(stageId ? { stageId } : {}),
        ...(sprintId === NO_SPRINT ? {} : { sprintId }),
        ...(description.current.trim() ? { description: description.current } : {}),
      }),
    )
    if (made) onCreated(made.id)
  }
  usePanelEscape(onClose, { onSubmit: () => void create() })

  return (
    <aside className="panel card-panel studio-panel np" aria-label={t('studio.newPiecePanel.newPiece')}>
      <div className="panel-h">
        <span className="dash-k">{t('studio.newPiecePanel.newPiece2')}</span>
        <span className="grow" />
        <IconButton small label={t('common.closeEsc')} onClick={onClose}>
          <IconCross size={14} sw={1.5} />
        </IconButton>
      </div>
      {studio.series.length === 0 ? (
        <div className="panel-body col g12">
          <p className="small">{t('studio.newPiecePanel.addASeriesIn')}</p>
        </div>
      ) : (
        <form
          id="new-piece"
          className="panel-body np-body"
          onSubmit={(e) => {
            e.preventDefault()
            void create()
          }}
        >
          <label className="np-field">
            <span className="dash-k">{t('studio.newPiecePanel.title')}</span>
            <TextInput
              autoFocus={focusOnOpen}
              className="np-title"
              value={title}
              invalid={!!taken}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('studio.newPiecePanel.whatItSAbout')}
              dir="auto"
            />
            {taken && (
              <span role="alert" className="np-taken">
                {t('studio.newPiecePanel.keyAlreadyHasThis', {
                  key: taken.key,
                  stageNameOf: stageNameOf(studio, taken.stageId),
                })}
                <Link to={wsUrl(ws, `studio/pieces/${encodeURIComponent(taken.id)}`)}>
                  {t('studio.newPiecePanel.openIt')}
                </Link>
              </span>
            )}
          </label>
          <div className="studio-editor-box">
            <Suspense fallback={<div className="skel" style={{ height: 120 }} />}>
              <LazyMarkdownEditor
                value=""
                people={mentionPeople(studio.members, studio.agents)}
                onChange={(md) => {
                  description.current = md
                }}
              />
            </Suspense>
          </div>
          <fieldset className="inv-set">
            <legend className="dash-k">{t('common.series')}</legend>
            <div className="inv-roles">
              {studio.series.map((x) => (
                <Button
                  key={x.id}
                  className={`inv-role${x.id === seriesId ? ' on' : ''}`}
                  aria-pressed={x.id === seriesId}
                  onClick={() => {
                    setSeriesId(x.id)
                    setChannel(null)
                  }}
                >
                  <span className={`inv-radio${x.id === seriesId ? ' on' : ''}`} aria-hidden="true" />
                  <span className="inv-role-t">
                    <b dir="auto">{x.name}</b>
                    <span className="np-meta">
                      {[x.format.toLocaleUpperCase(language), channelName(x.channelId)?.toLocaleUpperCase(language)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                </Button>
              ))}
            </div>
          </fieldset>
          <div className="np-row">
            <div className="np-field">
              <span className="dash-k">{t('common.formatCaps')}</span>
              <span className="np-static">
                {series ? formatLabel(series.format) : ''}
                {t('studio.newPiecePanel.fromTheSeries')}
              </span>
            </div>
            <div className="np-field">
              <span className="dash-k">{t('common.channelCaps')}</span>
              <Select
                ariaLabel={t('common.channel')}
                value={channelId}
                onChange={setChannel}
                options={[
                  ...studio.channels.map((c) => ({
                    value: c.id,
                    label:
                      c.id === series?.channelId ? t('studio.newPiecePanel.nameFromSeries', { name: c.name }) : c.name,
                    text: c.name,
                  })),
                  { value: NO_CHANNEL, label: t('studio.newPiecePanel.noChannelYet') },
                ]}
              />
            </div>
            <div className="np-field">
              <span className="dash-k">{t('common.sprint')}</span>
              <Select
                ariaLabel={t('studio.newPiecePanel.sprint')}
                value={sprintId}
                onChange={setSprint}
                options={[
                  ...sprints.map((x) => ({ value: x.id, label: x.name, text: x.name })),
                  { value: NO_SPRINT, label: t('common.noSprint') },
                ]}
              />
            </div>
          </div>
          {series && series.pages.length > 0 && (
            <div className="np-starts">
              <span className="dash-k">{t('studio.newPiecePanel.startsWithFromThe', { key: series.key })}</span>
              <span>
                {t('studio.newPiecePanel.pagesHint', {
                  pages: series.pages
                    .map((pg, i) =>
                      i === 0
                        ? t('studio.newPiecePanel.firstPage', { name: pg.name.toLocaleUpperCase(language) })
                        : pg.name.toLocaleUpperCase(language),
                    )
                    .join(' · '),
                })}
              </span>
            </div>
          )}
        </form>
      )}
      {studio.series.length > 0 && (
        <div className="np-foot">
          <span className="dash-k kbd-hint">{t('studio.newPiecePanel.toCreateEscTo')}</span>
          <Button
            type="submit"
            form="new-piece"
            variant="primary"
            busy={write.busy}
            disabled={!title.trim() || !!taken}
          >
            {t('studio.newPiecePanel.createPiece')}
          </Button>
        </div>
      )}
    </aside>
  )
}
