import { $remark } from '@milkdown/kit/utils'

type Mdast = { type: string; title?: string | null; children?: Mdast[] }

const isNode = (v: unknown): v is Mdast => typeof v === 'object' && v !== null && 'type' in v

/** Gives every image without a title an empty one (remark leaves it null), recursively. */
export function fillImageTitles(node: unknown): void {
  if (!isNode(node)) return
  if ((node.type === 'image' || node.type === 'image-block') && node.title == null) node.title = ''
  for (const child of node.children ?? []) fillImageTitles(child)
}

/**
 * Markdown images without a title parse to a null title, which the editor's image nodes refuse
 * (their title and caption must be strings): the image was dropped from the page. This fills it in.
 */
export const imageTitles = $remark('kovarImageTitles', () => () => fillImageTitles)
