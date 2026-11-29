import { Link } from 'react-router'

import { api } from '../api'
import { initials } from '../helpers/format'
import { fileMeta } from '../helpers/libraryView'
import { nameOf } from '../helpers/studio'
import { fileKind } from '../helpers/upload'
import { useInView } from '../hooks/useInView'
import { t } from '../i18n/t'
import type { Member, StudioFile } from '../types/studio'

const KIND_LABEL = {
  video: t('studio.fileCard.kind.video'),
  image: t('studio.fileCard.kind.image'),
  audio: t('studio.fileCard.kind.audio'),
  doc: t('studio.fileCard.kind.doc'),
  other: t('studio.fileCard.kind.file'),
}

/**
 * A file in the Library grid, as the design's card: its picture (or its kind on a tinted tile) with
 * the kind on it, its name, then who uploaded it (an agent's mark is dark), when, and its size.
 */
export function FileCard({
  ws,
  file,
  members,
  now,
  to,
  selected,
}: {
  ws: string
  file: StudioFile
  members: Member[]
  now: Date
  to: string
  selected: boolean
}) {
  const kind = fileKind(file.mime)
  const by = nameOf(members, file.uploadedBy)
  const agent = !members.some((m) => m.userId === file.uploadedBy)
  // A video's preview frame is fetched from the bucket only once its card comes near the screen.
  const [thumbRef, seen] = useInView<HTMLSpanElement>({ rootMargin: '300px', once: true })
  return (
    <Link to={to} className={`lib-card${selected ? ' sel' : ''}`} aria-current={selected || undefined}>
      <span ref={thumbRef} className={`lib-thumb kind-${kind}`} aria-hidden="true">
        {kind === 'image' && seen && <img src={api.fileUrl(ws, file.id)} alt="" loading="lazy" />}
        {kind === 'video' && seen && (
          <video src={`${api.fileUrl(ws, file.id)}#t=0.5`} preload="metadata" muted playsInline />
        )}
        <span className="lib-kind">{KIND_LABEL[kind]}</span>
      </span>
      <span className="lib-name" dir="auto" title={file.name}>
        {file.name}
      </span>
      <span className="lib-meta">
        <span className={`lib-av${agent ? ' agent' : ''}`} title={by}>
          {initials(by)}
        </span>
        <span className="grow trunc">{fileMeta(file, now)}</span>
      </span>
    </Link>
  )
}
