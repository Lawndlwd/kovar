import type { EditorView } from '@milkdown/kit/prose/view'
import { useRef } from 'react'
import { createPortal } from 'react-dom'

import { keepInViewport } from '../../helpers/dom'
import { useAnchoredPosition } from '../../hooks/useAnchoredPosition'
import { useScrollActiveIntoView } from '../../hooks/useScrollActiveIntoView'
import { t } from '../../i18n/t'
import type { PickItem } from './types'

export function PickMenu({
  view,
  at,
  heading,
  items,
  sel,
  setSel,
  onPick,
}: {
  view: EditorView
  at: number
  /** What the menu lists ("People", "Files and pieces"). */
  heading: string
  items: PickItem[]
  sel: number
  setSel: (i: number) => void
  onPick: (item: PickItem) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const pos = useAnchoredPosition(
    ref,
    () => {
      const c = view.coordsAtPos(at)
      const h = ref.current?.offsetHeight ?? 280
      const w = ref.current?.offsetWidth ?? 320
      const top = window.innerHeight - c.bottom < h + 12 && c.top > h + 12 ? c.top - h - 6 : c.bottom + 6
      return { top, left: keepInViewport(c.left, w) }
    },
    { at },
  )
  useScrollActiveIntoView(ref, sel)

  return createPortal(
    <div
      ref={ref}
      className="menu floating pick-menu"
      role="listbox"
      tabIndex={-1}
      style={pos}
      // Keep focus (and the caret) in the editor.
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="col" style={{ gap: 'var(--sp-1)' }}>
        <span className="mh">{heading}</span>
        {items.map((it, i) => (
          <button
            key={it.key}
            type="button"
            role="option"
            aria-selected={i === sel}
            className={`mi${i === sel ? ' on' : ''}`}
            onMouseMove={() => setSel(i)}
            onClick={() => onPick(it)}
          >
            {it.icon}
            <span className="grow trunc" style={{ textAlign: 'start' }}>
              {it.text}
            </span>
            {it.meta && <span className="mono-s muted trunc pick-meta">{it.meta}</span>}
          </button>
        ))}
      </div>
      <div className="row g12 mono-s muted pick-foot">
        <span>{t('components.markdown.pickMenu.move')}</span>
        <span>{t('components.markdown.pickMenu.insert')}</span>
        <span>{t('components.markdown.pickMenu.escClose')}</span>
      </div>
    </div>,
    document.body,
  )
}
