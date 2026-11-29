import { useRef, useState } from 'react'

import { api } from '../api'
import { useConfirm } from '../components/Dialog'
import { IconButton } from '../components/IconButton'
import { MenuItem } from '../components/MenuItem'
import { Popover } from '../components/Popover'
import { TextButton } from '../components/TextButton'
import { useSprints } from '../hooks/useSprints'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import { IconCross } from '../icons'
import type { StudioData } from '../types/studio'

/**
 * The dark bar under the table while pieces are selected: move them to a stage, put them in a sprint,
 * or drop them, all at once; × clears the selection.
 */
export function PiecesSelectionBar({
  ws,
  studio,
  ids,
  onClear,
}: {
  ws: string
  studio: StudioData
  ids: string[]
  onClear: () => void
}) {
  const write = useStudioWrite(ws)
  const confirm = useConfirm()
  const sprints = useSprints(ws).data ?? []
  const [menu, setMenu] = useState<'stage' | 'sprint' | null>(null)
  const stageBtn = useRef<HTMLButtonElement>(null)
  const sprintBtn = useRef<HTMLButtonElement>(null)
  const each = async (fn: (id: string) => Promise<unknown>) => {
    setMenu(null)
    const ok = await write.run(() => Promise.all(ids.map(fn)))
    if (ok) onClear()
  }
  const drop = async () => {
    const yes = await confirm({
      title: t('studio.piecesSelectionBar.dropPieces', { count: ids.length }),
      body: t('studio.piecesSelectionBar.theyLeaveTheBoard'),
      confirmLabel: t('studio.piecesSelectionBar.drop'),
      destructive: true,
    })
    if (yes) await each((id) => api.dropPiece(ws, id, t('studio.piecesSelectionBar.droppedReason')))
  }
  return (
    <div
      role="toolbar"
      aria-label={t('studio.piecesSelectionBar.idscountSelected', { count: ids.length })}
      className="psel-bar"
    >
      <span className="psel-n">{t('studio.piecesSelectionBar.idscountSelected2', { count: ids.length })}</span>
      <TextButton ref={stageBtn} className="psel-btn" onClick={() => setMenu(menu === 'stage' ? null : 'stage')}>
        {t('common.stage')}
      </TextButton>
      <Popover anchor={stageBtn} open={menu === 'stage'} onClose={() => setMenu(null)} role="menu">
        {studio.stages.map((s) => (
          <MenuItem key={s.id} onClick={() => void each((id) => api.movePiece(ws, id, s.id))}>
            {s.name}
          </MenuItem>
        ))}
      </Popover>
      <TextButton ref={sprintBtn} className="psel-btn" onClick={() => setMenu(menu === 'sprint' ? null : 'sprint')}>
        {t('common.sprint')}
      </TextButton>
      <Popover anchor={sprintBtn} open={menu === 'sprint'} onClose={() => setMenu(null)} role="menu">
        {sprints.map((s) => (
          <MenuItem key={s.id} onClick={() => void each((id) => api.patchPiece(ws, id, { sprintId: s.id }))}>
            {s.name}
          </MenuItem>
        ))}
        <MenuItem onClick={() => void each((id) => api.patchPiece(ws, id, { sprintId: null }))}>
          {t('common.noSprint')}
        </MenuItem>
      </Popover>
      <TextButton className="psel-btn danger" onClick={() => void drop()}>
        {t('studio.piecesSelectionBar.drop2')}
      </TextButton>
      <IconButton small label={t('studio.piecesSelectionBar.clearSelection')} className="psel-x" onClick={onClear}>
        <IconCross />
      </IconButton>
    </div>
  )
}
