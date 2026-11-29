import { Link } from 'react-router'

import { isLive, pieceTime } from '../helpers/studioPlan'
import { wsUrl } from '../helpers/urls'
import type { PieceSummary } from '../types/studio'

/** A piece in the calendar: its time and title; live ones filled. Drag it to another day. */
export function CalendarPiece({ ws, piece, draggable }: { ws: string; piece: PieceSummary; draggable: boolean }) {
  const time = pieceTime(piece)
  return (
    <Link
      to={wsUrl(ws, `studio/pieces/${encodeURIComponent(piece.id)}`)}
      className={`studio-slot${isLive(piece) ? ' live' : piece.posts.some((x) => x.state === 'failed') ? ' failed' : ' todo'}`}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-kovar-piece', piece.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      title={`${piece.key} · ${piece.title}`}
    >
      {(time || piece.numberLabel) && (
        <span className="studio-slot-time">
          {time}
          {time && piece.numberLabel ? ' · ' : ''}
          {piece.numberLabel && <bdi>{piece.numberLabel}</bdi>}
        </span>
      )}
      <span className="studio-slot-t trunc2" dir="auto">
        {piece.title}
      </span>
    </Link>
  )
}
