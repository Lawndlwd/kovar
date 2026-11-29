import { useRef, useState } from 'react'

import { Button } from '../components/Button'
import { Checkbox } from '../components/Checkbox'
import { Popover } from '../components/Popover'
import { t } from '../i18n/t'
import { TABLE_COLUMNS } from './PiecesTable'

/** COLUMNS · n: which of the table's columns show (the title always does). */
export function TableColumns({ hidden, onHidden }: { hidden: string[]; onHidden: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const shown = TABLE_COLUMNS.filter((c) => c.id === 'title' || !hidden.includes(c.id)).length + 1
  return (
    <>
      <Button ref={btn} size="sm" className="pv-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t('studio.tableColumns.columnsShown', { shown })}
      </Button>
      <Popover anchor={btn} open={open} onClose={() => setOpen(false)} align="end" className="menu pv-pop">
        <div className="col g8">
          {TABLE_COLUMNS.filter((c) => c.id !== 'title').map((c) => (
            <span key={c.id} className="row g8 small">
              <Checkbox
                label={c.label}
                checked={!hidden.includes(c.id)}
                onChange={(on) => onHidden(on ? hidden.filter((x) => x !== c.id) : [...hidden, c.id])}
              />
              {c.label}
            </span>
          ))}
        </div>
      </Popover>
    </>
  )
}
