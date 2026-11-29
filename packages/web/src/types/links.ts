/** Something a page can link to with `[[`: a studio file (it then shows under the link) or a piece. */
export type LinkTarget = {
  id: string
  label: string
  href: string
  kind: 'file' | 'piece'
  /** A word after the name in the menu (the file's kind, the piece's stage). */
  meta?: string
}
