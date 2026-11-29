import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { useConfirm } from '../components/Dialog'
import { IconButton } from '../components/IconButton'
import { TextInput } from '../components/TextInput'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import { IconPlus, IconTrash } from '../icons'
import type { PiecePage } from '../types/studio'

/** The piece's pages as tabs, with add, rename (double-click) and remove. */
export function PageTabs({
  ws,
  pieceId,
  pages,
  current,
  onPick,
  editable,
}: {
  ws: string
  pieceId: string
  pages: PiecePage[]
  current: string
  onPick: (id: string) => void
  editable: boolean
}) {
  const write = useStudioWrite(ws)
  const confirm = useConfirm()
  const [naming, setNaming] = useState<{ id: string | null; name: string } | null>(null)

  const submit = async () => {
    if (!naming?.name.trim()) return setNaming(null)
    const { id, name } = naming
    const page = await write.run(() =>
      id ? api.renamePage(ws, pieceId, id, name.trim()) : api.addPage(ws, pieceId, name.trim()),
    )
    if (page) {
      setNaming(null)
      onPick(page.id)
    }
  }
  const remove = async (page: PiecePage) => {
    const ok = await confirm({
      title: t('studio.pageTabs.removeThePageName', { name: page.name }),
      body: t('studio.pageTabs.itsTextIsDeleted'),
      confirmLabel: t('studio.pageTabs.removePage'),
      destructive: true,
    })
    if (!ok) return
    const done = await write.run(async () => {
      await api.removePage(ws, pieceId, page.id)
      return true
    })
    if (done) onPick(pages.find((p) => p.id !== page.id)?.id ?? '')
  }

  const input = (
    <form
      className="row g6"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <TextInput
        compact
        autoFocus
        aria-label={t('studio.pageTabs.pageName')}
        value={naming?.name ?? ''}
        onChange={(e) => setNaming((n) => (n ? { ...n, name: e.target.value } : n))}
        onBlur={() => void submit()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setNaming(null)
        }}
      />
    </form>
  )

  return (
    <div className="row g6 wrap studio-tabs" role="tablist" aria-label={t('studio.pageTabs.pages')}>
      {pages.map((p) =>
        naming?.id === p.id ? (
          <span key={p.id}>{input}</span>
        ) : (
          <span key={p.id} className="row g2">
            <Button
              size="sm"
              role="tab"
              aria-selected={p.id === current}
              variant={p.id === current ? 'primary' : 'ghost'}
              onClick={() => onPick(p.id)}
              onDoubleClick={() => editable && setNaming({ id: p.id, name: p.name })}
              title={editable ? t('studio.pageTabs.doubleClickToRename') : undefined}
            >
              {p.name}
            </Button>
            {editable && p.id === current && pages.length > 1 && (
              <IconButton
                small
                label={t('studio.pageTabs.removeName', { name: p.name })}
                onClick={() => void remove(p)}
              >
                <IconTrash size={12} />
              </IconButton>
            )}
          </span>
        ),
      )}
      {editable &&
        (naming?.id === null ? (
          input
        ) : (
          <Button size="sm" onClick={() => setNaming({ id: null, name: '' })}>
            <IconPlus size={12} />
            {t('studio.pageTabs.page')}
          </Button>
        ))}
    </div>
  )
}
