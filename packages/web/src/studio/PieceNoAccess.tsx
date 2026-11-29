import { useMutation } from '@tanstack/react-query'

import { api } from '../api'
import { Button } from '../components/Button'
import { ButtonLink } from '../components/ButtonLink'
import { errorMessage } from '../helpers/format'
import { wsUrl } from '../helpers/urls'
import { t, language } from '../i18n/t'
import type { StudioData } from '../types/studio'

/**
 * A piece in a channel your role leaves out, as the design's No access page: which channel it is
 * in, what you see, and Ask for access (the studio's owners get it in their Inbox).
 */
export function PieceNoAccess({
  ws,
  id,
  studio,
  message,
}: {
  ws: string
  id: string
  studio: StudioData
  /** The server's "This piece is in the … channel". */
  message: string
}) {
  const ask = useMutation({ mutationFn: () => api.askPieceAccess(ws, id) })
  const mine = studio.channels.map((c) => c.name)
  const sees =
    mine.length === 0
      ? t('studio.pieceNoAccess.noChannelYet')
      : t('studio.pieceNoAccess.channelsOnly', { count: mine.length, names: mine.join(t('studio.pieceNoAccess.and')) })
  const asked = ask.data?.asked ?? []
  return (
    <main className="noaccess">
      <div className="noaccess-box">
        <span className="dash-k">{t('studio.pieceNoAccess.noAccess')}</span>
        <h1 className="noaccess-h">{message}</h1>
        <span className="noaccess-p">{t('studio.pieceNoAccess.yourRoleLetsYou', { sees })}</span>
        <span className="row g8 wrap">
          {ask.isSuccess ? (
            <span className="pill on" role="status">
              {t('studio.pieceNoAccess.asked')}
              {asked.length > 0 ? ` · ${asked.join(', ').toLocaleUpperCase(language)}` : ''}
            </span>
          ) : (
            <Button variant="primary" busy={ask.isPending} onClick={() => ask.mutate()}>
              {t('studio.pieceNoAccess.askForAccess')}
            </Button>
          )}
          <ButtonLink className="noaccess-back" to={wsUrl(ws, 'studio/pieces')}>
            {t('studio.pieceNoAccess.backToMyPieces')}
          </ButtonLink>
        </span>
        {ask.isError && <span className="danger-t small">{errorMessage(ask.error)}</span>}
      </div>
    </main>
  )
}
