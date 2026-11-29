import type { ReactNode } from 'react'

import { ago } from '../helpers/dates'
import { eventLine } from '../helpers/studio'
import { IconCheck, IconChevRight, IconPlus, IconRetry, IconSpark, IconTrash, IconUpload } from '../icons'
import type { Member, PieceEvent } from '../types/studio'

/** The small mark of each thing that happens to a piece (comments are bubbles, see PieceComment). */
const MARK: Record<Exclude<PieceEvent['kind'], 'comment' | 'sent-back'>, ReactNode> = {
  created: <IconPlus size={11} />,
  stage: <IconChevRight size={11} />,
  approved: <IconCheck size={10} />,
  number: <IconSpark size={11} />,
  posted: <IconUpload size={11} />,
  dropped: <IconTrash size={11} />,
  restored: <IconRetry size={11} />,
}

/** One quiet line of a piece's timeline: a mark, what happened ("Dana moved it to Script"), when. */
export function PieceEventLine({ event: e, members, now }: { event: PieceEvent; members: Member[]; now: Date }) {
  if (e.kind === 'comment' || e.kind === 'sent-back') return null
  return (
    <div className={`plog-e ${e.kind}`}>
      <span className="plog-mark" aria-hidden="true">
        {MARK[e.kind]}
      </span>
      <span className="plog-e-t" dir="auto">
        {eventLine(e, members)}
      </span>
      <span className="plog-when">{ago(new Date(e.createdAt), now)}</span>
    </div>
  )
}
