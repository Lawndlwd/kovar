import { Link } from 'react-router'

import { channelShort } from '../helpers/studio'
import { wsUrl } from '../helpers/urls'
import type { Channel, PieceSummary } from '../types/studio'

/** A piece ready to post with no time yet, beside the calendar: drag it onto a day. */
export function CalendarReady({
  ws,
  piece,
  channel,
  draggable,
}: {
  ws: string
  piece: PieceSummary
  channel: Channel | undefined
  draggable: boolean
}) {
  return (
    <Link
      to={wsUrl(ws, `studio/pieces/${encodeURIComponent(piece.id)}`)}
      className="cal-ready-card"
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-kovar-piece', piece.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
    >
      <span className="cal-ready-m">
        {piece.key}
        {channel ? ` · ${channelShort(channel)}` : ''}
      </span>
      <span className="cal-ready-t" dir="auto">
        {piece.title}
      </span>
    </Link>
  )
}
