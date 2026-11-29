import type { EditorView } from '@milkdown/kit/prose/view'

/** Puts files somewhere lasting; resolves to the markdown that shows each (an image or a link). */
export type Upload = (file: File) => Promise<{ url: string; markdown: string }>

/** The files a drop or paste carries (not text or HTML that merely mentions one). */
export const filesOf = (data: DataTransfer | null): File[] => [...(data?.files ?? [])]

/**
 * Uploads `files` one after the other and inserts their markdown after the block at `pos` (never
 * splitting a line of text). A failed upload reports its own error; the others still go in.
 */
export async function insertFiles(
  view: EditorView,
  files: File[],
  pos: number,
  upload: Upload,
  insertAt: (markdown: string, pos: number) => void,
): Promise<void> {
  const parts: string[] = []
  for (const f of files) {
    try {
      parts.push((await upload(f)).markdown)
    } catch {
      // Reported by the upload.
    }
  }
  if (parts.length === 0) return
  const $pos = view.state.doc.resolve(Math.min(pos, view.state.doc.content.size))
  insertAt(parts.join('\n\n'), $pos.depth > 0 ? $pos.after(1) : $pos.pos)
}
