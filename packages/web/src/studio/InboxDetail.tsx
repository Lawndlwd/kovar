import { useState } from 'react'
import { useNavigate } from 'react-router'

import { api } from '../api'
import { Button } from '../components/Button'
import { ButtonLink } from '../components/ButtonLink'
import { MentionText } from '../components/MentionText'
import { VideoPlayer } from '../components/VideoPlayer'
import { ago } from '../helpers/dates'
import { INBOX_KIND } from '../helpers/inboxView'
import { canDo, mentionPeople, nameOf } from '../helpers/studio'
import { coverFile, fileKind } from '../helpers/upload'
import { wsUrl } from '../helpers/urls'
import { usePiece } from '../hooks/usePiece'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t, language } from '../i18n/t'
import type { InboxItem, StudioData } from '../types/studio'
import { SendBackModal } from './SendBackModal'

/**
 * The Inbox item you picked: what it is and when, the piece's cover, what was said, and the buttons
 * to decide right here (approve, send back), post it, or open the piece.
 */
export function InboxDetail({
  ws,
  studio,
  item,
  done,
  now,
}: {
  ws: string
  studio: StudioData
  item: InboxItem
  done: boolean
  now: Date
}) {
  const navigate = useNavigate()
  const write = useStudioWrite(ws)
  const [sending, setSending] = useState(false)
  const detail = usePiece(ws, item.pieceId ?? '').data
  const piece = detail?.piece
  const stage = studio.stages.find((s) => s.id === piece?.stageId)
  const pieceUrl = item.pieceId ? wsUrl(ws, `studio/pieces/${encodeURIComponent(item.pieceId)}`) : null
  const decide = !done && (item.kind === 'approve' || item.kind === 'new-version') && canDo(studio.me.role, 'review')
  const lastWord = detail?.events.findLast((e) => e.kind === 'comment' || e.kind === 'sent-back')
  const said = item.kind === 'approve' || item.kind === 'new-version' || item.kind === 'post' ? lastWord : undefined
  // The piece's cut (the video its page plays), else its first picture.
  const cover = detail ? coverFile(detail.files) : undefined
  return (
    <div className="inbox-d">
      <span className="inbox-d-k">
        {INBOX_KIND[item.kind]}
        {stage ? ` · ${stage.name.toLocaleUpperCase(language)}` : ''} ·{' '}
        {ago(new Date(item.at), now).toLocaleUpperCase(language)}
      </span>
      <h2 className="inbox-d-h" dir="auto">
        {item.title || t('studio.inboxDetail.aPiece')}
      </h2>
      <div className="inbox-d-body">
        {cover ? (
          fileKind(cover.mime) === 'video' ? (
            <VideoPlayer className="kv-inbox" src={api.fileUrl(ws, cover.id)} name={cover.name} />
          ) : (
            <span className="inbox-d-cover">
              <img src={api.fileUrl(ws, cover.id)} alt="" />
            </span>
          )
        ) : (
          piece?.format === 'video' && <span className="inbox-d-cover empty">{t('studio.inboxDetail.noCutYet')}</span>
        )}
        <div className="inbox-d-side">
          <div className="inbox-d-said">
            <span className="inbox-d-said-k">
              {said
                ? t('studio.inboxDetail.whatUppercaseSaid', {
                    name: nameOf(studio.members, said.userId).toLocaleUpperCase(language),
                  })
                : t('studio.inboxDetail.whatItSays')}
            </span>
            <span className="inbox-d-said-t" dir="auto">
              <MentionText text={said?.text ?? item.text} people={mentionPeople(studio.members, studio.agents)} />
            </span>
          </div>
          <div className="row g8 wrap">
            {decide && piece && (
              <>
                <Button
                  variant="primary"
                  busy={write.busy}
                  onClick={() => void write.run(() => api.approvePiece(ws, piece.id))}
                >
                  {t('common.approve')}
                </Button>
                <Button onClick={() => setSending(true)}>{t('studio.inboxDetail.sendBack')}</Button>
              </>
            )}
            {!done && item.notificationId && (
              <Button
                onClick={() => {
                  const id = item.notificationId
                  if (id)
                    void write.run(async () => {
                      await api.inboxDone(ws, id)
                      return true
                    })
                }}
              >
                {t('common.done')}
              </Button>
            )}
            {item.kind === 'access' && canDo(studio.me.role, 'members') && (
              <ButtonLink variant="primary" to={wsUrl(ws, 'studio/settings/members')}>
                {t('studio.inboxDetail.setTheirChannels')}
              </ButtonLink>
            )}
            {pieceUrl && (
              <ButtonLink variant="soft" to={pieceUrl}>
                {item.kind === 'post' ? t('studio.inboxDetail.postIt') : t('studio.inboxDetail.openPiece')}
              </ButtonLink>
            )}
          </div>
          <span className="inbox-d-note">
            {item.notificationId ? t('studio.inboxDetail.readItMarkIt') : t('studio.inboxDetail.doneWithItIt')}
          </span>
        </div>
      </div>
      {sending && detail && piece && stage && (
        <SendBackModal
          piece={piece}
          here={stage}
          stages={studio.stages}
          myVideoComments={detail.events.filter(
            (e) => e.kind === 'comment' && e.userId === studio.me.userId && e.videoAt !== null,
          )}
          busy={write.busy}
          onClose={() => setSending(false)}
          onSend={(note, to) =>
            void write
              .run(() => api.sendBackPiece(ws, piece.id, note, to))
              .then((ok) => {
                if (ok) {
                  setSending(false)
                  void navigate('.', { replace: true })
                }
                return ok
              })
          }
        />
      )}
    </div>
  )
}
