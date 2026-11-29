import type { Attrs, Node as PMNode, Schema } from '@milkdown/kit/prose/model'
import { TextSelection } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import type { ReactNode } from 'react'

import { t } from '../../i18n/t'
import {
  IconBulletList,
  IconChat,
  IconCode,
  IconDivider,
  IconFile,
  IconHeading,
  IconNumberList,
  IconQuote,
  IconText,
  IconTodo,
} from '../../icons'

/** One thing the page editor's / menu does: make a block, or type the start of another menu. */
export type SlashCommand = {
  id: string
  label: string
  /** The word shown on the right ("H1", "[[", "@"). */
  meta: string
  /** Other words it is found by. */
  words: string
  icon: ReactNode
  make?: (s: Schema) => PMNode | null
  /** Typed instead of a block: opens that menu ([[ files and pieces, @ people). */
  text?: string
}

const node = (s: Schema, name: string, attrs: Attrs | null = null, content?: PMNode | null): PMNode | null =>
  s.nodes[name]?.createAndFill(attrs, content ?? undefined) ?? null
const item = (s: Schema, attrs: Attrs | null = null) => node(s, 'list_item', attrs, node(s, 'paragraph'))

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    id: 'text',
    label: t('components.markdown.slashCommands.text'),
    meta: '',
    words: 'paragraph plain',
    icon: <IconText />,
    make: (s) => node(s, 'paragraph'),
  },
  ...[1, 2, 3].map((level) => ({
    id: `h${level}`,
    label: t('components.markdown.slashCommands.headingLevel', { level }),
    meta: t('components.markdown.slashCommands.hLevel', { level }),
    words: 'title heading',
    icon: <IconHeading />,
    make: (s: Schema) => node(s, 'heading', { level }),
  })),
  {
    id: 'bullets',
    label: t('components.markdown.slashCommands.bulletedList'),
    meta: '',
    words: 'list bullet unordered',
    icon: <IconBulletList />,
    make: (s) => node(s, 'bullet_list', null, item(s)),
  },
  {
    id: 'numbers',
    label: t('components.markdown.slashCommands.numberedList'),
    meta: '',
    words: 'list number ordered',
    icon: <IconNumberList />,
    make: (s) => node(s, 'ordered_list', null, item(s, { listType: 'ordered' })),
  },
  {
    id: 'todo',
    label: t('components.markdown.slashCommands.toDoList'),
    meta: '',
    words: 'task check todo',
    icon: <IconTodo />,
    make: (s) => node(s, 'bullet_list', null, item(s, { checked: false })),
  },
  {
    id: 'quote',
    label: t('components.markdown.slashCommands.quote'),
    meta: '',
    words: 'blockquote',
    icon: <IconQuote />,
    make: (s) => node(s, 'blockquote', null, node(s, 'paragraph')),
  },
  {
    id: 'code',
    label: t('components.markdown.slashCommands.code'),
    meta: '',
    words: 'code block snippet',
    icon: <IconCode />,
    make: (s) => node(s, 'code_block'),
  },
  {
    id: 'divider',
    label: t('components.markdown.slashCommands.divider'),
    meta: '',
    words: 'hr line rule separator',
    icon: <IconDivider />,
    make: (s) => node(s, 'hr'),
  },
  {
    id: 'link',
    label: t('components.markdown.slashCommands.linkAFileOr'),
    meta: '[[',
    words: 'link file piece library',
    icon: <IconFile />,
    text: '[[',
  },
  {
    id: 'mention',
    label: t('components.markdown.slashCommands.mentionSomeone'),
    meta: '@',
    words: 'mention person people',
    icon: <IconChat />,
    text: '@',
  },
]

/**
 * Runs a / command in place of the typed "/query" (`from`–`to`): on a line now empty, the line
 * becomes the block; mid-sentence, the block goes in under the line, so the sentence stays whole.
 */
export function runSlash(view: EditorView, cmd: SlashCommand, from: number, to: number) {
  const tr = view.state.tr.delete(from, to)
  if (cmd.text) {
    view.dispatch(tr.insertText(cmd.text, from).scrollIntoView())
    return
  }
  const block = cmd.make?.(view.state.schema)
  if (!block) return
  const $pos = tr.doc.resolve(from)
  const here = $pos.parent
  const start = $pos.before()
  const empty = here.isTextblock && here.content.size === 0
  if (empty) tr.replaceWith(start, $pos.after(), block)
  else tr.insert($pos.after(), block)
  const at = empty ? start : $pos.after()
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(at + 1, tr.doc.content.size))))
  view.dispatch(tr.scrollIntoView())
}
