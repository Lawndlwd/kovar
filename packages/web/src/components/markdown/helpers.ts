import type { Node as PMNode } from '@milkdown/kit/prose/model'
import { type EditorState, Plugin, PluginKey } from '@milkdown/kit/prose/state'
import { Decoration, DecorationSet, type EditorView } from '@milkdown/kit/prose/view'
import { $prose } from '@milkdown/kit/utils'

import type { Person } from '../../types/people'
import type { Live, Trigger } from './types'

/**
 * The menu being typed right before the caret, from the text before it on its line: `@query` (after
 * a space, a bracket or the line's start) mentions someone, `[[query` links a file or a piece, and
 * `/query` (at the line's start or after a space, so never in an address) inserts a block.
 */
export function triggerAt(before: string): { kind: '@' | '[[' | '/'; query: string; length: number } | null {
  const link = /\[\[([^[\]\n]{0,40})$/u.exec(before)
  if (link) return { kind: '[[', query: link[1] ?? '', length: (link[1] ?? '').length + 2 }
  const at = /(?:^|[\s(])@([\p{L}\p{N}._-]{0,30})$/u.exec(before)
  if (at) return { kind: '@', query: at[1] ?? '', length: (at[1] ?? '').length + 1 }
  const slash = /(?:^|\s)\/([\p{L}\p{N}]{0,20})$/u.exec(before)
  if (slash) return { kind: '/', query: slash[1] ?? '', length: (slash[1] ?? '').length + 1 }
  return null
}

/**
 * Whether Crepe's own / menu takes this one: a line that starts with "/" with the caret at its end,
 * outside lists and code. Ours covers everything else (mid-sentence, in lists).
 */
function crepeSlash(state: EditorState): boolean {
  const $from = state.selection.$from
  for (let d = $from.depth; d > 0; d--) if (['list_item', 'code_block'].includes($from.node(d).type.name)) return false
  const block = $from.parent
  return block.textContent.startsWith('/') && $from.parentOffset === block.content.size
}

/** The menu being typed right before the caret (see triggerAt), outside code. */
export function findTrigger(state: EditorState): Trigger | null {
  const { selection } = state
  if (!selection.empty) return null
  const $from = selection.$from
  if ($from.parent.type.spec.code || $from.marks().some((m) => m.type.spec.code)) return null
  const before = $from.parent.textBetween(Math.max(0, $from.parentOffset - 60), $from.parentOffset, undefined, '￼')
  const t = triggerAt(before)
  if (!t || (t.kind === '/' && crepeSlash(state))) return null
  return { kind: t.kind, query: t.query, from: $from.pos - t.length, to: $from.pos }
}

export const linksKey = new PluginKey<DecorationSet>('kovar-links')

const MENTION = /(^|[^\p{L}\p{N}_@/.])@([a-z0-9][a-z0-9-]{0,31})(?![\p{L}\p{N}_-])/gu

/** Highlights `@id` of known people as chips. */
function mentionDecorations(doc: PMNode, people: Person[]): DecorationSet {
  const byId = new Map(people.map((p) => [p.id, p]))
  const decos: Decoration[] = []
  doc.descendants((node, pos, parent) => {
    if (parent?.type.spec.code) return false
    if (node.isText && node.text && !node.marks.some((m) => m.type.spec.code)) {
      for (const m of node.text.matchAll(MENTION)) {
        const [, lead = '', id = ''] = m
        const p = byId.get(id)
        if (!p) continue
        const start = pos + m.index + lead.length
        decos.push(
          Decoration.inline(start, start + id.length + 1, {
            class: 'mention',
            title: p.name,
            style: p.color ? `--mention:${p.color}` : '',
          }),
        )
      }
    }
    return true
  })
  return DecorationSet.create(doc, decos)
}

export function linksPlugin(live: () => Live, onViewUpdate: (view: EditorView) => void) {
  return $prose(
    () =>
      new Plugin({
        key: linksKey,
        state: {
          init: (_, state) => mentionDecorations(state.doc, live().people),
          apply: (tr, set) => (tr.docChanged || tr.getMeta(linksKey) ? mentionDecorations(tr.doc, live().people) : set),
        },
        props: {
          decorations: (state) => linksKey.getState(state),
        },
        view: () => ({ update: (view) => onViewUpdate(view) }),
      }),
  )
}
