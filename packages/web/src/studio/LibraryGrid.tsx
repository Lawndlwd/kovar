import { useState } from 'react'

import { useInView } from '../hooks/useInView'
import { t } from '../i18n/t'
import type { Member, StudioFile } from '../types/studio'
import { FileCard } from './FileCard'

/** Cards drawn at first, and added each time the end of the grid comes near. */
const LIBRARY_PAGE = 48

/**
 * The Library's cards, drawn a page at a time: the next page is added when the end of the grid is
 * within a screen of view. Keyed by the folder and filters in LibraryView, so a new filter starts
 * again from the first page.
 */
export function LibraryGrid({
  ws,
  files,
  members,
  now,
  linkTo,
  selectedId,
}: {
  ws: string
  files: StudioFile[]
  members: Member[]
  now: Date
  linkTo: (id: string) => string
  selectedId: string | null
}) {
  const [limit, setLimit] = useState(LIBRARY_PAGE)
  const [endRef] = useInView<HTMLDivElement>({
    rootMargin: '600px',
    onEnter: () => setLimit((n) => n + LIBRARY_PAGE),
  })
  const more = files.length > limit
  return (
    <>
      <div className="lib-grid">
        {files.slice(0, limit).map((f) => (
          <FileCard
            key={f.id}
            ws={ws}
            file={f}
            members={members}
            now={now}
            to={linkTo(f.id)}
            selected={f.id === selectedId}
          />
        ))}
      </div>
      {more && (
        // Remounted after each page (its key), so a still-visible end asks for the next page too.
        <div key={limit} ref={endRef} className="studio-files-end mono-s muted">
          {files.length - limit}
          {t('studio.libraryGrid.more')}
        </div>
      )}
    </>
  )
}
