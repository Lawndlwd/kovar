import { Segmented } from '../components/Segmented'
import { Select } from '../components/Select'
import type { LibraryFilter } from '../helpers/libraryView'
import { t, language } from '../i18n/t'
import type { Member } from '../types/studio'

const KINDS = [
  { value: 'all', label: t('studio.libraryFilters.all') },
  { value: 'video', label: t('studio.libraryFilters.video') },
  { value: 'image', label: t('studio.libraryFilters.image') },
  { value: 'audio', label: t('studio.libraryFilters.audio') },
  { value: 'doc', label: t('studio.libraryFilters.docs') },
] as const

const PIECE = {
  any: t('studio.libraryFilters.piece.any'),
  yes: t('studio.libraryFilters.piece.yes'),
  no: t('studio.libraryFilters.piece.no'),
}
const SORT = {
  newest: t('studio.libraryFilters.sort.newest'),
  oldest: t('studio.libraryFilters.sort.oldest'),
  name: t('studio.libraryFilters.name'),
  size: t('studio.libraryFilters.sort.size'),
}

/** The Library's chips: a kind, then who uploaded it, on a piece or not, and the order; the count on the right. */
export function LibraryFilters({
  filter,
  onChange,
  uploaders,
  count,
}: {
  filter: LibraryFilter
  onChange: (f: LibraryFilter) => void
  /** Who uploaded the studio's files: members and agents, by id. */
  uploaders: Array<Pick<Member, 'userId' | 'name'>>
  count: string
}) {
  const byName = uploaders.find((u) => u.userId === filter.by)?.name
  return (
    <div className="lib-chips">
      <Segmented
        label={t('studio.libraryFilters.kind')}
        value={filter.kind}
        onChange={(kind) => onChange({ ...filter, kind })}
        options={KINDS.map((k) => ({ value: k.value, label: k.label }))}
      />
      <Select
        className={`lib-chip${filter.by === 'anyone' ? '' : ' on'}`}
        ariaLabel={t('studio.libraryFilters.uploadedBy')}
        value={filter.by}
        onChange={(by) => onChange({ ...filter, by })}
        trigger={
          <span className="trunc">
            {t('studio.libraryFilters.byUppercase', { name: (byName ?? 'anyone').toLocaleUpperCase(language) })}
          </span>
        }
        options={[
          { value: 'anyone', label: t('studio.libraryFilters.anyone') },
          ...uploaders.map((u) => ({ value: u.userId, label: u.name, text: u.name })),
        ]}
      />
      <Select
        className={`lib-chip${filter.piece === 'any' ? '' : ' on'}`}
        ariaLabel={t('studio.libraryFilters.onAPiece')}
        value={filter.piece}
        onChange={(piece) => onChange({ ...filter, piece })}
        trigger={<span>{PIECE[filter.piece]}</span>}
        options={[
          { value: 'any', label: t('studio.libraryFilters.onAPieceOr') },
          { value: 'yes', label: t('studio.libraryFilters.onAPiece') },
          { value: 'no', label: t('studio.libraryFilters.onNoPiece') },
        ]}
      />
      <Select
        className="lib-chip"
        ariaLabel={t('studio.libraryFilters.order')}
        value={filter.sort}
        onChange={(sort) => onChange({ ...filter, sort })}
        trigger={<span>{SORT[filter.sort]}</span>}
        options={[
          { value: 'newest', label: t('studio.libraryFilters.newestFirst') },
          { value: 'oldest', label: t('studio.libraryFilters.oldestFirst') },
          { value: 'name', label: t('studio.libraryFilters.byName') },
          { value: 'size', label: t('studio.libraryFilters.biggestFirst') },
        ]}
      />
      <span className="grow" />
      <span className="lib-count">{count}</span>
    </div>
  )
}
