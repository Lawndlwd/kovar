import { Crepe } from '@milkdown/crepe'

// oxlint-disable-next-line import/no-unassigned-import -- CSS import
import '@milkdown/crepe/theme/common/style.css'
// oxlint-disable-next-line import/no-unassigned-import -- CSS import
import '@milkdown/crepe/theme/frame.css'
import { editorViewCtx } from '@milkdown/kit/core'
import type { EditorView } from '@milkdown/kit/prose/view'
import { replaceRange } from '@milkdown/kit/utils'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { highlight, matchesAll, queryWords } from '../../helpers/textMatch'
import { t } from '../../i18n/t'
import { IconFile, IconPieces } from '../../icons'
import type { LinkTarget } from '../../types/links'
import type { Person } from '../../types/people'
import { PersonAvatar } from '../PersonAvatar'
import { CREPE_TEXT } from './crepeText'
import { embedsPlugin } from './embedsPlugin'
import { filesOf, insertFiles, type Upload } from './files'
import { findTrigger, linksKey, linksPlugin } from './helpers'
import { imageTitles } from './imageTitles'
import { PickMenu } from './PickMenu'
import { runSlash, SLASH_COMMANDS } from './slashCommands'
import type { Live, PickItem, Trigger } from './types'

/**
 * Notion-style WYSIWYG markdown editor. Uncontrolled: remount (via key) to load new content.
 *
 * Typing `@` mentions one of `people` (a studio's members and agents), written `@handle`; typing `[[`
 * searches `links` (the studio's files and pieces) by name and puts in a link to the one picked;
 * typing `/` mid-sentence or in a list inserts a block (Crepe's own / menu takes a line starting with
 * "/"). With
 * `upload`, dropped or pasted files (and the image block's upload) are stored by it and shown in
 * the page.
 */
const NOBODY: Person[] = []
const NO_LINKS: LinkTarget[] = []

export function MarkdownEditor({
  value,
  onChange,
  people = NOBODY,
  links = NO_LINKS,
  upload,
}: {
  value: string
  onChange: (md: string) => void
  people?: Person[]
  links?: LinkTarget[]
  upload?: Upload
}) {
  const root = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<EditorView | null>(null)
  // The ProseMirror plugin is created once; it reads the latest people through this.
  const live = useEffectEvent((): Live => ({ people }))
  const initial = useEffectEvent(() => value)
  const change = useEffectEvent((md: string) => onChange(md))
  const uploader = useEffectEvent((): Upload | undefined => upload)
  // Inserts markdown at a position, once the editor exists.
  const insertMd = useRef<((markdown: string, pos: number) => void) | null>(null)
  // Files dropped or pasted: handled before the editor's own image handling, which would split the
  // text for pictures and drop anything else.
  const takeFiles = (
    data: DataTransfer | null,
    at: (v: EditorView) => number,
    e: { preventDefault: () => void; stopPropagation: () => void },
  ) => {
    const dropped = filesOf(data)
    const put = insertMd.current
    if (!upload || !view || !put || dropped.length === 0) return
    e.preventDefault()
    e.stopPropagation()
    void insertFiles(view, dropped, at(view), upload, put)
  }

  const [trigger, setTrigger] = useState<Trigger | null>(null)
  const dismissed = useRef<number | null>(null)
  const onViewUpdate = useEffectEvent((v: EditorView) => {
    const item = findTrigger(v.state)
    if (!item || item.from !== dismissed.current) dismissed.current = null
    setTrigger(item && item.from !== dismissed.current && v.hasFocus() ? item : null)
  })

  useEffect(() => {
    const host = root.current
    if (!host) return
    // A container per instance: under StrictMode the second editor mounts while the first is
    // still being torn down, and they must not share the DOM.
    const el = document.createElement('div')
    host.append(el)
    const onUpload = async (file: File) => {
      const up = uploader()
      if (!up) return URL.createObjectURL(file)
      return (await up(file)).url
    }
    const crepe = new Crepe({
      root: el,
      defaultValue: initial(),
      featureConfigs: {
        [Crepe.Feature.Placeholder]: CREPE_TEXT.placeholder,
        [Crepe.Feature.Toolbar]: CREPE_TEXT.toolbar,
        [Crepe.Feature.LinkTooltip]: CREPE_TEXT.linkTooltip,
        [Crepe.Feature.CodeMirror]: CREPE_TEXT.codeMirror,
        [Crepe.Feature.ImageBlock]: {
          ...CREPE_TEXT.imageBlock,
          onUpload,
          blockOnUpload: onUpload,
          inlineOnUpload: onUpload,
        },
        // The + and drag handle sit in the editor's own left gutter (kovar.css), close to the line.
        [Crepe.Feature.BlockEdit]: { ...CREPE_TEXT.blockEdit, blockHandle: { getOffset: () => 4 } },
      },
    })
    crepe.editor.use(imageTitles)
    crepe.editor.use(embedsPlugin)
    crepe.editor.use(linksPlugin(live, onViewUpdate))
    insertMd.current = (md, pos) => crepe.editor.action(replaceRange(md, { from: pos, to: pos }))
    let ready = false
    let cancelled = false
    crepe.on((l) =>
      l.markdownUpdated((_ctx, md, prev) => {
        if (ready && !cancelled && md !== prev) change(md)
      }),
    )
    const created = crepe.create().then(() => {
      if (cancelled) return null
      ready = true
      setView(crepe.editor.ctx.get(editorViewCtx))
      return null
    })
    return () => {
      cancelled = true
      setView(null)
      void created.then(() => {
        void crepe.destroy()
        el.remove()
        return null
      })
    }
  }, [])

  // Mention chips depend on who exists: redraw when people load or change.
  useEffect(() => {
    if (view) view.dispatch(view.state.tr.setMeta(linksKey, people))
  }, [people, view])

  const items: PickItem[] = []
  if (trigger) {
    const words = queryWords(trigger.query)
    const m = (s: string) => !words.length || matchesAll(s, words)
    if (trigger.kind === '@')
      for (const p of people.filter((person) => m(`${person.name} ${person.id}`)).slice(0, 6))
        items.push({
          key: `p:${p.id}`,
          icon: <PersonAvatar id={p.id} people={people} />,
          text: highlight(p.name, words),
          meta: `@${p.id}`,
          person: p,
        })
    else if (trigger.kind === '/')
      for (const c of SLASH_COMMANDS.filter((x) => m(`${x.label} ${x.words} ${x.meta}`)))
        items.push({ key: `c:${c.id}`, icon: c.icon, text: highlight(c.label, words), meta: c.meta, command: c })
    else
      for (const l of links.filter((x) => m(x.label)).slice(0, 8))
        items.push({
          key: `${l.kind}:${l.id}`,
          icon: l.kind === 'file' ? <IconFile size={15} /> : <IconPieces size={15} />,
          text: highlight(l.label, words),
          meta:
            l.meta ??
            (l.kind === 'file'
              ? t('components.markdown.markdownEditor.file')
              : t('components.markdown.markdownEditor.piece')),
          link: l,
        })
  }

  // Back to the first item whenever the query changes.
  const [sel, setSel] = useState(0)
  const triggerKey = trigger ? `${trigger.kind}${trigger.query}` : ''
  const [selFor, setSelFor] = useState(triggerKey)
  if (selFor !== triggerKey) {
    setSelFor(triggerKey)
    setSel(0)
  }

  const pick = (item: PickItem) => {
    if (!view || !trigger) return
    if ('command' in item) runSlash(view, item.command, trigger.from, trigger.to)
    else if ('person' in item)
      view.dispatch(view.state.tr.insertText(`@${item.person.id} `, trigger.from, trigger.to).scrollIntoView())
    else {
      // The name, linked; a file linked alone on its line then shows under it.
      const { schema } = view.state
      const linkType = schema.marks.link
      const tr = view.state.tr.replaceWith(
        trigger.from,
        trigger.to,
        schema.text(item.link.label, linkType ? [linkType.create({ href: item.link.href })] : []),
      )
      if (linkType) tr.removeStoredMark(linkType)
      view.dispatch(tr.insertText(' ').scrollIntoView())
    }
    view.focus()
  }

  const open = !!trigger && items.length > 0

  return (
    <>
      <div
        ref={root}
        className="md-editor"
        onDropCapture={(e) =>
          takeFiles(
            e.dataTransfer,
            (v) => v.posAtCoords({ left: e.clientX, top: e.clientY })?.pos ?? v.state.selection.to,
            e,
          )
        }
        onPasteCapture={(e) => takeFiles(e.clipboardData, (v) => v.state.selection.to, e)}
        onKeyDownCapture={(e) => {
          if (!open) return
          const stop = () => {
            e.preventDefault()
            e.stopPropagation()
          }
          if (e.key === 'ArrowDown') {
            stop()
            setSel((s) => (s + 1) % items.length)
          } else if (e.key === 'ArrowUp') {
            stop()
            setSel((s) => (s - 1 + items.length) % items.length)
          } else if (e.key === 'Enter' || e.key === 'Tab') {
            stop()
            const item = items[Math.min(sel, items.length - 1)]
            if (item) pick(item)
          } else if (e.key === 'Escape') {
            stop()
            dismissed.current = trigger.from
            setTrigger(null)
          }
        }}
        onBlur={() => setTrigger(null)}
      />
      {open && view && (
        <PickMenu
          view={view}
          at={trigger.from}
          heading={
            trigger.kind === '@'
              ? t('components.markdown.markdownEditor.people')
              : trigger.kind === '/'
                ? t('components.markdown.markdownEditor.insert')
                : t('components.markdown.markdownEditor.filesAndPieces')
          }
          items={items}
          sel={sel}
          setSel={setSel}
          onPick={pick}
        />
      )}
    </>
  )
}
