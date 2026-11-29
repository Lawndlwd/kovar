import { useState } from 'react'

import { api } from '../api'
import { FilePickButton } from '../components/FilePickButton'
import { Select } from '../components/Select'
import { VideoPlayer } from '../components/VideoPlayer'
import { timecode } from '../helpers/format'
import { fileKind } from '../helpers/upload'
import { t } from '../i18n/t'
import type { PieceEvent, StudioFile } from '../types/studio'

/**
 * The piece's cut, the way the design shows it: the video at phone size, Kovar's player with a
 * timeline that marks each comment (click one to jump there), and which cut it is and where it's kept. No
 * video yet: a place to drop it.
 */
export function PieceFigure({
  ws,
  files,
  comments,
  canAdd,
  onFiles,
  onPaused,
  onMeta,
}: {
  ws: string
  files: StudioFile[]
  comments: PieceEvent[]
  canAdd: boolean
  onFiles: (files: File[]) => void
  onPaused: (at: number | null) => void
  /** Its size and length once the video has loaded (for the format chip). */
  onMeta: (width: number, height: number, seconds: number) => void
}) {
  const videos = files.filter((f) => fileKind(f.mime) === 'video')
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const cut = videos.find((f) => f.id === pickedId) ?? videos[0]
  const drop = {
    onDragOver: (e: React.DragEvent) => {
      if (!canAdd || !e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      setOver(true)
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => {
      setOver(false)
      const list = [...e.dataTransfer.files]
      if (!canAdd || list.length === 0) return
      e.preventDefault()
      onFiles(list)
    },
  }
  if (!cut)
    return (
      <figure className={`piece-fig piece-fig-empty${over ? ' is-drop' : ''}`} {...drop}>
        <span className="piece-fig-empty-t">{t('studio.pieceFigure.noCutYet')}</span>
        <span className="small muted">{t('studio.pieceFigure.dropTheVideoHere')}</span>
        {canAdd && (
          <FilePickButton size="sm" accept="video/*" onPick={onFiles}>
            {t('studio.pieceFigure.addTheVideo')}
          </FilePickButton>
        )}
      </figure>
    )
  return (
    <figure className={`piece-fig${over ? ' is-drop' : ''}`} {...drop}>
      <VideoPlayer
        key={cut.id}
        className="kv-cut"
        src={api.fileUrl(ws, cut.id)}
        name={cut.name}
        marks={comments
          .filter((c) => c.videoAt !== null)
          .map((c) => ({ id: c.id, at: c.videoAt ?? 0, title: `${timecode(c.videoAt ?? 0)} · ${c.text}` }))}
        onMeta={onMeta}
        onPaused={onPaused}
      />
      <figcaption className="piece-fig-cap">
        {videos.length > 1 ? (
          <Select
            compact
            ariaLabel={t('studio.pieceFigure.whichCut')}
            value={cut.id}
            onChange={setPickedId}
            options={videos.map((f) => ({ value: f.id, label: t('studio.pieceFigure.cutName', { name: f.name }) }))}
          />
        ) : (
          <span className="trunc">{t('studio.pieceFigure.cutName', { name: cut.name })}</span>
        )}
        <span>{cut.storage === 's3' ? t('studio.pieceFigure.fromS3') : t('studio.pieceFigure.onTheServer')}</span>
      </figcaption>
    </figure>
  )
}
