import { useState } from 'react'

import { api } from '../api'
import { TextButton } from '../components/TextButton'
import { byStage, canDo, nextNumberLabel } from '../helpers/studio'
import { useNow } from '../hooks/useNow'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t, language } from '../i18n/t'
import type { Channel, PieceSummary, StudioData } from '../types/studio'
import { PieceTile } from './PieceTile'

/** A row of the board: one channel's pieces (or all of them, grouped by stage only). */
type Lane = { id: string; channel: Channel | null; name: string; meta: string; pieces: PieceSummary[] }

const NONE = '-'

/** "YOUTUBE · TIKTOK · NEXT CASE #14": where a channel posts and its next running number. */
function laneMeta(c: Channel): string {
  const parts = c.platforms.map((p) => p.toLocaleUpperCase(language))
  const next = nextNumberLabel(c)
  if (next) parts.push(t('studio.piecesBoard.next', { number: next }))
  return parts.join(' · ')
}

function lanesOf(studio: StudioData, pieces: PieceSummary[], byChannel: boolean): Lane[] {
  if (!byChannel) return [{ id: 'all', channel: null, name: '', meta: '', pieces }]
  const lanes: Lane[] = studio.channels
    .map((c) => ({
      id: c.id,
      channel: c,
      name: c.name,
      meta: laneMeta(c),
      pieces: pieces.filter((p) => p.channelId === c.id),
    }))
    .filter((l) => l.pieces.length > 0 || pieces.length === 0 || studio.channels.length <= 3)
  const loose = pieces.filter((p) => !p.channelId)
  if (loose.length) lanes.push({ id: NONE, channel: null, name: t('common.noChannel'), meta: '', pieces: loose })
  return lanes
}

/**
 * The pieces as a board: a lane per channel (or one lane, grouped by stage only), a column per stage.
 * A review stage says so; the posting column counts against the channel's daily target. Drop a card
 * on another column to move it; "+ Add" starts a piece right there.
 */
export function PiecesBoard({
  ws,
  studio,
  pieces,
  withDropped,
  byChannel,
  onAdd,
}: {
  ws: string
  studio: StudioData
  pieces: PieceSummary[]
  withDropped: boolean
  byChannel: boolean
  onAdd: ((stageId: string, channelId: string | null) => void) | null
}) {
  const write = useStudioWrite(ws)
  const [over, setOver] = useState<string | null>(null)
  const canMove = canDo(studio.me.role, 'make')
  const canReview = canDo(studio.me.role, 'review')
  const now = useNow(60_000)
  return (
    <div className="pboard-scroll">
      <div className="pboard">
        {lanesOf(studio, pieces, byChannel).map((lane) => {
          const columns = byStage(lane.pieces, studio.stages, withDropped)
          return (
            <section key={lane.id} className="plane" aria-label={lane.name || t('common.pieces')}>
              {lane.name && (
                <div className="plane-h">
                  <span className="plane-name" dir="auto">
                    {lane.name}
                  </span>
                  <span className="plane-meta">{lane.meta}</span>
                </div>
              )}
              <div
                className="plane-cols"
                style={{ gridTemplateColumns: `repeat(${studio.stages.length}, minmax(0, 1fr))` }}
              >
                {studio.stages.map((stage) => {
                  const list = columns.get(stage.id) ?? []
                  const key = `${lane.id}:${stage.id}`
                  const limit = stage.kind === 'post' ? (lane.channel?.perDayMax ?? null) : null
                  return (
                    <div
                      key={stage.id}
                      className={`pcol${over === key ? ' is-drop' : ''}`}
                      aria-label={stage.name}
                      onDragOver={(e) => {
                        if (!canMove || !e.dataTransfer.types.includes('application/x-kovar-piece')) return
                        e.preventDefault()
                        setOver(key)
                      }}
                      onDragLeave={() => setOver(null)}
                      onDrop={(e) => {
                        setOver(null)
                        const id = e.dataTransfer.getData('application/x-kovar-piece')
                        const piece = pieces.find((p) => p.id === id)
                        if (!piece || piece.stageId === stage.id) return
                        e.preventDefault()
                        void write.run(() => api.movePiece(ws, id, stage.id))
                      }}
                    >
                      <div className="pcol-h">
                        <span className="pcol-name">{stage.name}</span>
                        {stage.review && (
                          <span className="pcol-review" title={t('studio.piecesBoard.aReviewStepApprove')}>
                            {t('common.review')}
                          </span>
                        )}
                        <span className="pcol-count">{limit ? `${list.length}/${limit}` : list.length}</span>
                      </div>
                      {list.map((p) => (
                        <PieceTile
                          key={p.id}
                          ws={ws}
                          piece={p}
                          channel={lane.channel ?? studio.channels.find((c) => c.id === p.channelId)}
                          series={studio.series.find((s) => s.id === p.seriesId)}
                          stage={stage}
                          canReview={canReview}
                          now={now}
                        />
                      ))}
                      {onAdd && (
                        <TextButton className="pcol-add" onClick={() => onAdd(stage.id, lane.channel?.id ?? null)}>
                          {t('studio.piecesBoard.add')}
                        </TextButton>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
