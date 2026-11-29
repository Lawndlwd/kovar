import { Link } from 'react-router'

import { api } from '../api'
import { useConfirm } from '../components/Dialog'
import { IconButton } from '../components/IconButton'
import { PageColumn } from '../components/PageColumn'
import { Select } from '../components/Select'
import { TextButton } from '../components/TextButton'
import { VideoPlayer } from '../components/VideoPlayer'
import { buttonClass } from '../helpers/buttons'
import { relativeDayTime } from '../helpers/dates'
import { canDo, nameOf } from '../helpers/studio'
import { fileKind, fileSize } from '../helpers/upload'
import { wsUrl } from '../helpers/urls'
import { usePanelEscape } from '../hooks/usePanelEscape'
import { usePieces } from '../hooks/usePieces'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import { IconCross } from '../icons'
import type { LibraryData, StudioData, StudioFile } from '../types/studio'

const NONE = '-'

/**
 * The chosen file, in the Library's right column as the design draws it: a preview, its name, who
 * uploaded it, when, its size, the piece it is in and where it is kept; then download, add to a
 * piece, move to a folder and delete.
 */
export function FileAside({
  ws,
  studio,
  library,
  file,
  onClose,
}: {
  ws: string
  studio: StudioData
  library: LibraryData
  file: StudioFile
  onClose: () => void
}) {
  usePanelEscape(onClose)
  const write = useStudioWrite(ws)
  const confirm = useConfirm()
  const pieces = (usePieces(ws).data ?? []).filter((p) => !p.dropped)
  const piece = pieces.find((p) => p.id === file.pieceId)
  const folder = library.folders.find((f) => f.id === file.folderId)
  const canEdit = canDo(studio.me.role, 'make')
  const kind = fileKind(file.mime)
  const src = api.fileUrl(ws, file.id)

  const remove = async () => {
    const ok = await confirm({
      title: t('studio.fileAside.deleteName', { name: file.name }),
      body: t('studio.fileAside.itIsDeletedFor'),
      confirmLabel: t('studio.fileAside.deleteFile'),
      destructive: true,
    })
    if (!ok) return
    const done = await write.run(async () => {
      await api.deleteFile(ws, file.id)
      return true
    })
    if (done) onClose()
  }

  return (
    <PageColumn as="aside" label={t('studio.fileAside.fileName', { name: file.name })} className="lib-aside">
      <div className={`lib-preview kind-${kind}`}>
        {kind === 'image' && <img src={src} alt={file.name} />}
        {kind === 'video' && <VideoPlayer className="kv-aside" src={src} name={file.name} />}
        {kind === 'audio' && (
          // oxlint-disable-next-line jsx-a11y/media-has-caption -- studio audio has no caption track
          <audio src={src} controls preload="metadata" />
        )}
        {(kind === 'doc' || kind === 'other') && (
          <span className="lib-kind">{kind === 'doc' ? t('studio.fileAside.doc') : t('studio.fileAside.file')}</span>
        )}
        <IconButton small className="lib-close" label={t('common.closeEsc')} onClick={onClose}>
          <IconCross size={14} sw={1.5} />
        </IconButton>
      </div>
      <b className="lib-aside-name" dir="auto">
        {file.name}
      </b>
      <span className="lib-facts">
        <span className="dash-k">{t('studio.fileAside.uploadedBy')}</span>
        <span>{nameOf(studio.members, file.uploadedBy)}</span>
        <span className="dash-k">{t('studio.fileAside.when')}</span>
        <span>{relativeDayTime(new Date(file.createdAt))}</span>
        <span className="dash-k">{t('studio.fileAside.size')}</span>
        <span>
          {fileSize(file.size)} · {file.mime}
        </span>
        <span className="dash-k">{t('studio.fileAside.usedIn')}</span>
        <span>
          {piece ? (
            <Link to={wsUrl(ws, `studio/pieces/${encodeURIComponent(piece.id)}`)}>
              {piece.key} · <span dir="auto">{piece.title}</span>
            </Link>
          ) : (
            t('studio.fileAside.noPiece')
          )}
        </span>
        <span className="dash-k">{t('studio.fileAside.folder')}</span>
        <span dir="auto">{folder?.name ?? t('studio.fileAside.noFolder')}</span>
        <span className="dash-k">{t('studio.fileAside.stored')}</span>
        <span className="lib-stored">
          {file.storage === 's3' ? t('studio.fileAside.inTheStudioBucket') : t('studio.fileAside.onThisServer')}
        </span>
      </span>
      <span className="lib-actions">
        <a className={buttonClass('ghost', 'sm', 'pv-btn')} href={api.fileUrl(ws, file.id, true)} download={file.name}>
          {t('studio.fileAside.download')}
        </a>
        {canEdit && (
          <>
            <Select
              searchable
              className="lib-act"
              ariaLabel={t('studio.fileAside.addToAPiece')}
              value={file.pieceId ?? NONE}
              onChange={(v) => void write.run(() => api.patchFile(ws, file.id, { pieceId: v === NONE ? null : v }))}
              trigger={<span>{piece ? t('studio.fileAside.onAPiece') : t('studio.fileAside.addToPiece')}</span>}
              options={[
                { value: NONE, label: t('studio.fileAside.noPiece') },
                ...pieces.map((p) => ({ value: p.id, label: `${p.key} · ${p.title}`, text: `${p.key} ${p.title}` })),
              ]}
            />
            <Select
              className="lib-act"
              ariaLabel={t('studio.fileAside.moveToAFolder')}
              value={file.folderId ?? NONE}
              onChange={(v) => void write.run(() => api.patchFile(ws, file.id, { folderId: v === NONE ? null : v }))}
              trigger={<span>{t('studio.fileAside.move')}</span>}
              options={[
                { value: NONE, label: t('studio.fileAside.noFolder') },
                ...library.folders.map((f) => ({ value: f.id, label: f.name, text: f.name })),
              ]}
            />
            <TextButton className="mem-revoke" onClick={() => void remove()}>
              {t('studio.fileAside.delete')}
            </TextButton>
          </>
        )}
      </span>
    </PageColumn>
  )
}
