import { IconButton } from '../components/IconButton'
import { MentionText } from '../components/MentionText'
import { ago } from '../helpers/dates'
import { initials, timecode } from '../helpers/format'
import { nameOf } from '../helpers/studio'
import { t } from '../i18n/t'
import { IconAgents, IconChat, IconTrash } from '../icons'
import type { Person } from '../types/people'
import type { Member, PieceEvent } from '../types/studio'

const str = (v: unknown) => (typeof v === 'string' ? v : '')

/**
 * A comment on a piece as a speech bubble: who said it (initials, or the AI's mark), when, the moment
 * of the cut it is pinned to, and the words with their @mentions. Yours are tinted; a send-back is
 * tinted red and says where it went. Its writer (or an owner) can remove a comment.
 */
export function PieceComment({
  event: e,
  members,
  people,
  me,
  now,
  onRemove,
}: {
  event: PieceEvent
  members: Member[]
  people: Person[]
  me: string
  now: Date
  /** Set when this comment can be removed. */
  onRemove?: () => void
}) {
  const mine = e.userId === me
  // An agent (its key's handle) reads by its name; a member by theirs.
  const agent = people.find((p) => p.builtin && p.id === e.userId)
  const who = mine ? t('studio.pieceComment.you') : (agent?.name ?? nameOf(members, e.userId))
  const sentBack = e.kind === 'sent-back'
  return (
    <article className={`plog-c${mine ? ' mine' : ''}${sentBack ? ' back' : ''}`}>
      <span className="plog-av" aria-hidden="true">
        {e.userId === 'ai' ? <IconChat size={15} /> : agent ? <IconAgents size={15} /> : initials(who)}
      </span>
      <div className="plog-bubble">
        <span className="plog-meta">
          <b dir="auto">{who}</b>
          {sentBack && (
            <span className="plog-back">{t('studio.pieceComment.sentItBackTo', { str: str(e.data.to) })}</span>
          )}
          {e.videoAt !== null && <span className="plog-at">{timecode(e.videoAt)}</span>}
          <span className="plog-when">{ago(new Date(e.createdAt), now)}</span>
          {onRemove && (
            <IconButton small className="plog-rm" label={t('studio.pieceComment.removeThisComment')} onClick={onRemove}>
              <IconTrash size={12} />
            </IconButton>
          )}
        </span>
        <span className="plog-text" dir="auto">
          <MentionText text={e.text} people={people} />
        </span>
      </div>
    </article>
  )
}
