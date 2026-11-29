import { Link } from 'react-router'

import { Checkbox } from '../components/Checkbox'
import { Tag } from '../components/Tag'
import { platformShort } from '../helpers/pieceCard'
import { platformDots, postAtLabel, reviewLabel, tableGroups, tableNumber } from '../helpers/pieceTable'
import { canDo } from '../helpers/studio'
import { wsUrl } from '../helpers/urls'
import { useNow } from '../hooks/useNow'
import { t, language } from '../i18n/t'
import type { PieceSummary, StudioData } from '../types/studio'

/** The table's columns, in order; any but the title can be hidden (COLUMNS). */
export const TABLE_COLUMNS = [
  { id: 'key', label: t('studio.piecesTable.key') },
  { id: 'number', label: t('studio.piecesTable.no') },
  { id: 'title', label: t('studio.piecesTable.title') },
  { id: 'format', label: t('common.formatCaps') },
  { id: 'series', label: t('common.series') },
  { id: 'channel', label: t('common.channelCaps') },
  { id: 'review', label: t('common.review') },
  { id: 'at', label: t('studio.piecesTable.postAt') },
  { id: 'posts', label: t('studio.piecesTable.platforms') },
  { id: 'views', label: t('studio.piecesTable.views24h') },
  { id: 'follows', label: t('studio.piecesTable.follows24h') },
] as const

type ColumnId = (typeof TABLE_COLUMNS)[number]['id']

/**
 * Every piece as rows: what waits for a review first, then each stage. A row's box selects it for the
 * bar at the bottom (move, sprint, drop). Hidden columns stay hidden (COLUMNS).
 */
export function PiecesTable({
  ws,
  studio,
  pieces,
  withDropped,
  hidden,
  selected,
  onSelect,
}: {
  ws: string
  studio: StudioData
  pieces: PieceSummary[]
  withDropped: boolean
  hidden: string[]
  selected: string[]
  onSelect: (ids: string[]) => void
}) {
  const now = useNow(60_000)
  const canReview = canDo(studio.me.role, 'review')
  const groups = tableGroups(pieces, studio.stages, withDropped)
  const cols = TABLE_COLUMNS.filter((c) => c.id === 'title' || !hidden.includes(c.id))
  const shows = (id: ColumnId) => cols.some((c) => c.id === id)
  const platforms = [...new Set(studio.channels.flatMap((c) => c.platforms))].map(platformShort).join(' · ')
  if (groups.length === 0) return <p className="small muted">{t('studio.piecesTable.noPiecesHere')}</p>
  return (
    <div className="ptable-wrap">
      <table className="ptable">
        <thead>
          <tr>
            <th scope="col" aria-label={t('studio.piecesTable.select')} />
            {cols.map((c) => (
              <th key={c.id} scope="col" className={c.id === 'views' || c.id === 'follows' ? 'num' : undefined}>
                {c.id === 'posts' ? platforms || c.label : c.label}
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.id}>
            <tr>
              <td colSpan={cols.length + 1} className="ptable-group">
                {g.name} · {g.rows.length}
              </td>
            </tr>
            {g.rows.map((p) => {
              const channel = studio.channels.find((c) => c.id === p.channelId)
              const series = studio.series.find((s) => s.id === p.seriesId)
              const review = reviewLabel(p, studio.stages, canReview)
              const on = selected.includes(p.id)
              return (
                <tr key={p.id} className={`${on ? 'sel' : ''}${p.dropped ? ' ghosted' : ''}`.trim() || undefined}>
                  <td>
                    <Checkbox
                      checked={on}
                      label={t('studio.piecesTable.selectKey', { key: p.key })}
                      onChange={(v) => onSelect(v ? [...selected, p.id] : selected.filter((x) => x !== p.id))}
                    />
                  </td>
                  {shows('key') && <td className="mono">{p.key}</td>}
                  {shows('number') && (
                    <td className="mono strong" dir={channel?.dir}>
                      <bdi>{p.numberLabel ?? '—'}</bdi>
                    </td>
                  )}
                  <td className="title" dir="auto">
                    <Link to={wsUrl(ws, `studio/pieces/${encodeURIComponent(p.id)}`)}>{p.title}</Link>
                  </td>
                  {shows('format') && (
                    <td>
                      <Tag of={p.format}>{p.format.toLocaleUpperCase(language)}</Tag>
                    </td>
                  )}
                  {shows('series') && (
                    <td>
                      {series ? (
                        <Tag of={series.key} dir="auto">
                          {series.name}
                        </Tag>
                      ) : (
                        '—'
                      )}
                    </td>
                  )}
                  {shows('channel') && (
                    <td>
                      {channel ? (
                        <Tag of={channel.name} dir="auto">
                          {channel.name}
                        </Tag>
                      ) : (
                        '—'
                      )}
                    </td>
                  )}
                  {shows('review') && (
                    <td>
                      <span className={review.bad ? 'ptag bad' : 'ptable-quiet'}>{review.label}</span>
                    </td>
                  )}
                  {shows('at') && <td className="mono">{postAtLabel(p, now)}</td>}
                  {shows('posts') && <td className="mono-11">{platformDots(p, channel)}</td>}
                  {shows('views') && <td className="mono num">{tableNumber(p.views)}</td>}
                  {shows('follows') && <td className="mono num">{tableNumber(p.follows)}</td>}
                </tr>
              )
            })}
          </tbody>
        ))}
      </table>
    </div>
  )
}
