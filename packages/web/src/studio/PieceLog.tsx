import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { MentionTextArea } from '../components/MentionTextArea'
import { timecode } from '../helpers/format'
import { mentionPeople } from '../helpers/studio'
import { useNow } from '../hooks/useNow'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import type { Member, PieceEvent, StudioAgent } from '../types/studio'
import { PieceComment } from './PieceComment'
import { PieceEventLine } from './PieceEventLine'

/**
 * Comments & decisions: a box to comment (pinned to the paused moment of the video), then everything
 * said and decided, newest first: comments, approvals, sends back, moves. Your own comments can go.
 */
export function PieceLog({
  ws,
  pieceId,
  events,
  members,
  agents,
  me,
  canRemoveAny,
  pausedAt,
}: {
  ws: string
  pieceId: string
  events: PieceEvent[]
  members: Member[]
  agents: StudioAgent[]
  me: string
  canRemoveAny: boolean
  pausedAt: number | null
}) {
  const write = useStudioWrite(ws)
  const now = useNow(60_000)
  const [text, setText] = useState('')
  const people = mentionPeople(members, agents)
  const send = async () => {
    if (!text.trim()) return
    if (await write.run(() => api.addPieceComment(ws, pieceId, text.trim(), pausedAt ?? undefined))) setText('')
  }
  return (
    <section className="piece-log" aria-label={t('studio.pieceLog.commentsAndDecisions')}>
      <h2 className="piece-log-h">{t('studio.pieceLog.commentsDecisions')}</h2>
      <form
        className="piece-compose"
        onSubmit={(e) => {
          e.preventDefault()
          void send()
        }}
      >
        <span className="piece-card-k">
          {pausedAt !== null
            ? t('studio.pieceLog.commentAtTimecodePaused', { timecode: timecode(pausedAt) })
            : t('studio.pieceLog.comment')}
        </span>
        <MentionTextArea
          rows={2}
          autoGrow={160}
          value={text}
          onValue={setText}
          people={people}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              void send()
            }
          }}
          placeholder={t('studio.pieceLog.whatShouldChangeHere')}
          aria-label={t('studio.pieceLog.comment2')}
          dir="auto"
        />
        <span className="row g8" style={{ justifyContent: 'flex-end' }}>
          <Button type="submit" size="sm" variant="primary" busy={write.busy} disabled={!text.trim()}>
            {t('studio.pieceLog.comment')}
          </Button>
        </span>
      </form>
      <div className="plog">
        {events.toReversed().map((e) =>
          e.kind === 'comment' || e.kind === 'sent-back' ? (
            <PieceComment
              key={e.id}
              event={e}
              members={members}
              people={people}
              me={me}
              now={now}
              {...(e.kind === 'comment' && (e.userId === me || canRemoveAny)
                ? {
                    onRemove: () =>
                      void write.run(async () => {
                        await api.removePieceComment(ws, pieceId, e.id)
                        return true
                      }),
                  }
                : {})}
            />
          ) : (
            <PieceEventLine key={e.id} event={e} members={members} now={now} />
          ),
        )}
      </div>
    </section>
  )
}
