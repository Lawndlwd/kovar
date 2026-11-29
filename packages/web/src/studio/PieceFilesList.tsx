import { useState } from 'react'
import { Link } from 'react-router'

import { FilePickButton } from '../components/FilePickButton'
import { fileSize } from '../helpers/upload'
import { wsUrl } from '../helpers/urls'
import type { Uploading } from '../hooks/useUploads'
import { t } from '../i18n/t'
import type { StudioFile } from '../types/studio'
import { UploadProgress } from './UploadProgress'

/** FILES · n: the piece's files (kept in the Library), name and size; drop or add more. */
export function PieceFilesList({
  ws,
  files,
  canAdd,
  uploading,
  onFiles,
}: {
  ws: string
  files: StudioFile[]
  canAdd: boolean
  uploading: Uploading[]
  onFiles: (files: File[]) => void
}) {
  const [over, setOver] = useState(false)
  return (
    <section
      className={`piece-card${over ? ' is-drop' : ''}`}
      aria-label={t('common.files')}
      onDragOver={(e) => {
        if (!canAdd || !e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false)
        const list = [...e.dataTransfer.files]
        if (!canAdd || list.length === 0) return
        e.preventDefault()
        onFiles(list)
      }}
    >
      <span className="row between g8">
        <span className="piece-card-k">{t('studio.pieceFilesList.filesFilescount', { count: files.length })}</span>
        {canAdd && (
          <FilePickButton size="sm" onPick={onFiles}>
            {t('studio.pieceFilesList.add')}
          </FilePickButton>
        )}
      </span>
      {files.length === 0 && <span className="small muted">{t('studio.pieceFilesList.dropFilesHereFootage')}</span>}
      {files.map((f) => (
        <Link key={f.id} to={`${wsUrl(ws, 'studio/library')}?file=${encodeURIComponent(f.id)}`} className="piece-file">
          <span className="trunc">{f.name}</span>
          <span className="muted">{fileSize(f.size)}</span>
        </Link>
      ))}
      <UploadProgress uploading={uploading} />
    </section>
  )
}
