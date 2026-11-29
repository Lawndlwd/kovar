import type { Node as PMNode } from '@milkdown/kit/prose/model'
import { Plugin, PluginKey } from '@milkdown/kit/prose/state'
import { Decoration, DecorationSet } from '@milkdown/kit/prose/view'
import { $prose } from '@milkdown/kit/utils'
import { createRoot, type Root } from 'react-dom/client'

import { embedOf, linksIn } from '../../helpers/embeds'
import { LinkEmbed } from './LinkEmbed'

const embedsKey = new PluginKey<DecorationSet>('kovar-embeds')
const roots = new WeakMap<Element, Root>()

/** Every link in a paragraph, in order and each once: linked text, and addresses typed as plain text. */
function linksInNode(node: PMNode): Array<{ href: string; text: string }> {
  const out: Array<{ href: string; text: string }> = []
  const add = (href: string, text: string) => {
    const had = out.find((l) => l.href === href)
    if (had) had.text ||= text
    else out.push({ href, text })
  }
  node.forEach((child) => {
    const href: unknown = child.marks.find((m) => m.type.name === 'link')?.attrs.href
    if (typeof href === 'string') add(href, child.text ?? '')
    else if (child.isText) for (const l of linksIn(child.text ?? '')) add(l.href, l.text)
  })
  return out
}

/**
 * The previews of a paragraph's links (YouTube, pictures, videos, sounds, PDFs), right after it: in a
 * list, inside its item, so they line up with its text.
 */
function embedDecorations(doc: PMNode): DecorationSet {
  const decos: Decoration[] = []
  doc.descendants((node, pos) => {
    if (node.type.name !== 'paragraph') return true
    for (const link of linksInNode(node)) {
      const embed = embedOf(link.href, link.text)
      if (!embed) continue
      decos.push(
        Decoration.widget(
          pos + node.nodeSize,
          () => {
            const host = document.createElement('div')
            host.className = 'md-embed-host'
            host.contentEditable = 'false'
            const root = createRoot(host)
            root.render(<LinkEmbed embed={embed} name={link.text} />)
            roots.set(host, root)
            return host
          },
          {
            key: `embed:${link.href}`,
            side: 1,
            ignoreSelection: true,
            stopEvent: () => true,
            destroy: (dom) => {
              const root = dom instanceof Element ? roots.get(dom) : undefined
              // Unmount after ProseMirror is done with the node (React refuses to unmount mid-render).
              if (root) queueMicrotask(() => root.unmount())
            },
          },
        ),
      )
    }
    return false
  })
  return DecorationSet.create(doc, decos)
}

/** Shows YouTube players, pictures, videos, sounds and PDFs under the paragraphs that link them. */
export const embedsPlugin = $prose(
  () =>
    new Plugin({
      key: embedsKey,
      state: {
        init: (_, state) => embedDecorations(state.doc),
        apply: (tr, set) => (tr.docChanged ? embedDecorations(tr.doc) : set),
      },
      props: { decorations: (state) => embedsKey.getState(state) },
    }),
)
