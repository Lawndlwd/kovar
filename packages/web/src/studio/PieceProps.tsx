import { api } from '../api'
import { DatePicker } from '../components/DatePicker'
import { useConfirm } from '../components/Dialog'
import { Select } from '../components/Select'
import { TextButton } from '../components/TextButton'
import { nameOf, stageNameOf } from '../helpers/studio'
import { useSprints } from '../hooks/useSprints'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t, language } from '../i18n/t'
import type { PieceSummary, StudioData } from '../types/studio'

const NONE = '-'

/**
 * The piece's properties, as a list of name and value: channel, stage, number, format, series,
 * sprint, who made it, when it goes out. Those you may change are controls; dropping it is at the end.
 */
export function PieceProps({
  ws,
  studio,
  piece,
  createdBy,
  canEdit,
}: {
  ws: string
  studio: StudioData
  piece: PieceSummary
  createdBy: string
  canEdit: boolean
}) {
  const write = useStudioWrite(ws)
  const confirm = useConfirm()
  const sprints = useSprints(ws).data ?? []
  const series = studio.series.find((s) => s.id === piece.seriesId)
  const channel = studio.channels.find((c) => c.id === piece.channelId)
  const numbers = studio.stages.find((s) => s.numbers)
  const patch = (body: Parameters<typeof api.patchPiece>[2]) => void write.run(() => api.patchPiece(ws, piece.id, body))
  const drop = async () => {
    const ok = await confirm({
      title: t('studio.pieceProps.dropKey', { key: piece.key }),
      body: t('studio.pieceProps.itLeavesTheBoard'),
      confirmLabel: t('studio.pieceProps.dropIt'),
      destructive: true,
    })
    if (ok) await write.run(() => api.dropPiece(ws, piece.id, ''))
  }
  return (
    <section className="piece-props" aria-label={t('common.properties')}>
      <span className="piece-prop-k">{t('common.channelCaps')}</span>
      {canEdit ? (
        <Select
          compact
          ariaLabel={t('common.channel')}
          value={piece.channelId ?? NONE}
          onChange={(v) => patch({ channelId: v === NONE ? null : v })}
          options={[
            ...studio.channels.map((c) => ({ value: c.id, label: c.name, text: c.name })),
            { value: NONE, label: t('common.noChannel') },
          ]}
        />
      ) : (
        <span dir="auto">{channel?.name ?? t('common.noChannel')}</span>
      )}
      <span className="piece-prop-k">{t('common.stage')}</span>
      {canEdit ? (
        <Select
          compact
          ariaLabel={t('studio.pieceProps.stage')}
          value={piece.stageId}
          onChange={(stageId) => void write.run(() => api.movePiece(ws, piece.id, stageId))}
          options={studio.stages.map((s) => ({ value: s.id, label: s.name }))}
        />
      ) : (
        <span>{stageNameOf(studio, piece.stageId) || '?'}</span>
      )}
      <span className="piece-prop-k">{t('studio.pieceProps.number')}</span>
      <span dir={channel?.dir}>
        {piece.numberLabel ? (
          <bdi>{piece.numberLabel}</bdi>
        ) : numbers ? (
          t('studio.pieceProps.givenAtName', { name: numbers.name })
        ) : (
          '—'
        )}
      </span>
      <span className="piece-prop-k">{t('common.formatCaps')}</span>
      <span>{piece.format.charAt(0).toLocaleUpperCase(language) + piece.format.slice(1)}</span>
      <span className="piece-prop-k">{t('common.series')}</span>
      <span dir="auto">{series?.name ?? '—'}</span>
      {sprints.length > 0 && (
        <>
          <span className="piece-prop-k">{t('common.sprint')}</span>
          {canEdit ? (
            <Select
              compact
              ariaLabel={t('studio.pieceProps.sprint')}
              value={piece.sprintId ?? NONE}
              onChange={(v) => patch({ sprintId: v === NONE ? null : v })}
              options={[
                ...sprints.map((s) => ({ value: s.id, label: s.name, text: s.name })),
                { value: NONE, label: t('common.noSprint') },
              ]}
            />
          ) : (
            <span>{sprints.find((s) => s.id === piece.sprintId)?.name ?? t('common.noSprint')}</span>
          )}
        </>
      )}
      <span className="piece-prop-k">{t('studio.pieceProps.madeBy')}</span>
      <span>{nameOf(studio.members, createdBy)}</span>
      <span className="piece-prop-k">{t('studio.pieceProps.postAt')}</span>
      {canEdit ? (
        <DatePicker
          compact
          withTime
          optionalTime
          ariaLabel={t('studio.pieceProps.postAt2')}
          value={piece.postAt ?? undefined}
          onChange={(postAt) => patch({ postAt })}
          placeholder={t('studio.pieceProps.noTimeYet')}
        />
      ) : (
        <span>{piece.postAt ?? t('studio.pieceProps.noTimeYet')}</span>
      )}
      {canEdit && !piece.dropped && !piece.posts.some((p) => p.state === 'live') && (
        <TextButton className="piece-drop" onClick={() => void drop()}>
          {t('studio.pieceProps.dropThisPiece')}
        </TextButton>
      )}
    </section>
  )
}
