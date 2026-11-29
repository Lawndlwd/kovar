import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { IconButton } from '../components/IconButton'
import { displayLocale, t } from '../i18n/t'
import { IconPin, IconTrash } from '../icons'
import type { Memory } from '../types/memory'
import { TYPE_INFO } from './helpers'

export function MemoryList({
  title,
  meta,
  items,
  total,
  openFile,
  onOpen,
  onDelete,
  onNew,
}: {
  title: string
  meta: string
  items: Memory[]
  total: number
  openFile?: string
  onOpen: (m: Memory) => void
  onDelete: (m: Memory) => void
  onNew: () => void
}) {
  return (
    <Card title={`${title} · ${total}`} meta={meta}>
      <div className="col">
        {items.map((m) => (
          <div key={m.file} className={`lr row-link memory-row${openFile === m.file ? ' hl' : ''}`}>
            <button
              type="button"
              className="row g10 grow"
              style={{ textAlign: 'start', alignItems: 'flex-start', minWidth: 0 }}
              onClick={() => onOpen(m)}
            >
              <span className="col grow g4" style={{ minWidth: 0 }}>
                <span className="row g8">
                  {m.pinned && <IconPin />}
                  <b style={{ fontWeight: 500 }} className="trunc">
                    {m.title}
                  </b>
                </span>
                <span className="small muted clamp2">
                  {m.description || m.body.slice(0, 160) || t('memory.memoryList.empty')}
                </span>
              </span>
              {m.type && <span className="label alt">{TYPE_INFO[m.type].label}</span>}
              <span className="mono-s muted" style={{ whiteSpace: 'nowrap', paddingTop: 'var(--sp-1)' }}>
                {new Date(m.updated).toLocaleDateString(displayLocale)}
              </span>
            </button>
            <IconButton
              small
              label={t('memory.memoryList.deleteTitle', { title: m.title })}
              className="mem-del"
              onClick={() => onDelete(m)}
            >
              <IconTrash />
            </IconButton>
          </div>
        ))}
        {!items.length && (
          <div className="lr small muted between">
            <span>{total ? t('memory.memoryList.nothingMatches') : t('memory.memoryList.nothingYetTheAi')}</span>
            {!total && (
              <Button size="sm" onClick={onNew}>
                {t('memory.memoryList.add')}
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}
