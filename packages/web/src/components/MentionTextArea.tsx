import { type KeyboardEvent, useRef, useState } from 'react'

import { type MentionAt, mentionAt, putMention } from '../helpers/mentions'
import { highlight, matchesAll, queryWords } from '../helpers/textMatch'
import { useScrollActiveIntoView } from '../hooks/useScrollActiveIntoView'
import { t } from '../i18n/t'
import type { Person } from '../types/people'
import { PersonAvatar } from './PersonAvatar'
import { TextArea, type TextAreaProps } from './TextArea'

/**
 * A text box where typing `@` offers `people` (members, then agents), as the page editor does: ↑ ↓
 * to move, ↵ or Tab to put `@handle`, Esc to close. Everything else is a plain TextArea.
 */
export function MentionTextArea({
  value,
  onValue,
  people,
  onKeyDown,
  ...rest
}: Omit<TextAreaProps, 'value' | 'onChange'> & {
  value: string
  onValue: (value: string) => void
  people: Person[]
}) {
  const box = useRef<HTMLTextAreaElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [caret, setCaret] = useState<number | null>(null)
  const [closedAt, setClosedAt] = useState<number | null>(null)
  const [sel, setSel] = useState(0)
  const at = caret === null ? null : mentionAt(value, caret)
  const words = queryWords(at?.query ?? '')
  const found = at ? people.filter((p) => !words.length || matchesAll(`${p.name} ${p.id}`, words)).slice(0, 6) : []
  const open = !!at && at.from !== closedAt && found.length > 0
  const active = Math.min(sel, found.length - 1)
  useScrollActiveIntoView(menu, active)

  const track = (el: HTMLTextAreaElement) => {
    const next = el.selectionStart === el.selectionEnd ? el.selectionStart : null
    if (next !== caret) setSel(0)
    setCaret(next)
  }
  const pick = (where: MentionAt, p: Person) => {
    const put = putMention(value, where, p.id)
    onValue(put.text)
    setCaret(put.caret)
    // Once React has written the new text, put the caret after the mention.
    requestAnimationFrame(() => {
      box.current?.focus()
      box.current?.setSelectionRange(put.caret, put.caret)
    })
  }
  const keys = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (open) {
      const step = (d: number) => {
        e.preventDefault()
        setSel((active + d + found.length) % found.length)
      }
      if (e.key === 'ArrowDown') return step(1)
      if (e.key === 'ArrowUp') return step(-1)
      const p = found[active]
      if ((e.key === 'Enter' || e.key === 'Tab') && !e.metaKey && !e.ctrlKey && p) {
        e.preventDefault()
        return pick(at, p)
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        return setClosedAt(at.from)
      }
    }
    onKeyDown?.(e)
  }

  return (
    <span className="mention-box">
      <TextArea
        ref={box}
        value={value}
        onChange={(e) => {
          onValue(e.target.value)
          track(e.target)
        }}
        onSelect={(e) => track(e.currentTarget)}
        onBlur={() => setCaret(null)}
        onKeyDown={keys}
        aria-autocomplete="list"
        aria-expanded={open}
        {...rest}
      />
      {open && (
        <div
          ref={menu}
          className="menu pick-menu mention-menu"
          role="listbox"
          aria-label={t('components.mentionTextArea.people')}
          tabIndex={-1}
          // Keep focus (and the caret) in the text box.
          onMouseDown={(e) => e.preventDefault()}
        >
          <span className="mh">{t('components.mentionTextArea.people')}</span>
          {found.map((p, i) => (
            <button
              key={p.id}
              type="button"
              role="option"
              aria-selected={i === active}
              className={`mi${i === active ? ' on' : ''}`}
              onMouseMove={() => setSel(i)}
              onClick={() => pick(at, p)}
            >
              <PersonAvatar id={p.id} people={people} />
              <span className="grow trunc" style={{ textAlign: 'start' }}>
                {highlight(p.name, words)}
              </span>
              <span className="mono-s muted trunc pick-meta">@{p.id}</span>
            </button>
          ))}
        </div>
      )}
    </span>
  )
}
