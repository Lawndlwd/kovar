import { Link } from 'react-router'

import { api } from '../api'
import { Tag } from '../components/Tag'
import { cardFlag, cardWhen, platformChips } from '../helpers/pieceCard'
import { wsUrl } from '../helpers/urls'
import { useInView } from '../hooks/useInView'
import { language } from '../i18n/t'
import type { Channel, PieceSummary, Series, Stage } from '../types/studio'

/**
 * A piece on the board: its cover, key and format, running number, title, then its series, when it
 * goes out (or how it did) and what it waits for, and where it is live. A piece waiting for you has a
 * red edge. Drag it to another column to move it.
 */
export function PieceTile({
  ws,
  piece,
  channel,
  series,
  stage,
  canReview,
  now,
}: {
  ws: string
  piece: PieceSummary
  channel: Channel | undefined
  series: Series | undefined
  stage: Stage | undefined
  canReview: boolean
  now: Date
}) {
  const flag = cardFlag(piece, canReview)
  const when = cardWhen(piece, stage, now)
  const chips = platformChips(piece, channel?.platforms)
  // A cover is fetched only once its card is near the screen.
  const [coverRef, seen] = useInView<HTMLSpanElement>({ rootMargin: '300px', once: true })
  const coverUrl = piece.cover ? api.fileUrl(ws, piece.cover.id) : null
  return (
    <Link
      to={wsUrl(ws, `studio/pieces/${encodeURIComponent(piece.id)}`)}
      className={`pcard${flag?.bad ? ' bad' : ''}${piece.dropped ? ' ghosted' : ''}`}
      draggable={!piece.dropped}
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-kovar-piece', piece.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
    >
      {coverUrl && (
        <span ref={coverRef} className="pcard-thumb" aria-hidden="true">
          {seen &&
            (piece.cover?.kind === 'video' ? (
              <video src={`${coverUrl}#t=0.5`} preload="metadata" muted playsInline />
            ) : (
              <img src={coverUrl} alt="" loading="lazy" />
            ))}
        </span>
      )}
      <span className="pcard-meta">
        <span>{piece.key}</span>
        <Tag of={piece.format}>{piece.format.toLocaleUpperCase(language)}</Tag>
        <span className="grow" />
        {piece.numberLabel && (
          <span className="pcard-num" dir={channel?.dir}>
            <bdi>{piece.numberLabel}</bdi>
          </span>
        )}
      </span>
      <span className="pcard-title" dir="auto">
        {piece.title}
      </span>
      <span className="pcard-tags">
        {series && (
          <span className="ptag series" dir="auto">
            {series.name}
          </span>
        )}
        {when && <span className="ptag when">{when}</span>}
        {flag && <span className={`ptag ${flag.bad ? 'bad' : 'ok'}`}>{flag.label}</span>}
      </span>
      {chips.length > 0 && (
        <span className="pchips">
          {chips.map((c) => (
            <span key={c.platform} className={`pchip ${c.state}`} title={c.title}>
              {c.short}
            </span>
          ))}
        </span>
      )}
    </Link>
  )
}
