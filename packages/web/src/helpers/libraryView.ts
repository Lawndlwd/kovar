import { t, language } from '../i18n/t'
import type { StudioFile } from '../types/studio'
import { MONTHS_SHORT } from './dates'
import { formatNumber } from './format'
import { type FileKind, fileKind, fileSize } from './upload'

/** The Library's filter chips and menus. */
export type LibraryFilter = {
  kind: FileKind | 'all'
  /** Who uploaded it (a user id), or "anyone". */
  by: string
  /** On a piece, not on one, or either. */
  piece: 'any' | 'yes' | 'no'
  sort: 'newest' | 'oldest' | 'name' | 'size'
  words: string
}

export const LIBRARY_FILTER: LibraryFilter = { kind: 'all', by: 'anyone', piece: 'any', sort: 'newest', words: '' }

const SORTS: Record<LibraryFilter['sort'], (a: StudioFile, b: StudioFile) => number> = {
  newest: (a, b) => b.createdAt - a.createdAt,
  oldest: (a, b) => a.createdAt - b.createdAt,
  name: (a, b) => a.name.localeCompare(b.name),
  size: (a, b) => b.size - a.size,
}

/** The files the chips, menus and search keep, in the chosen order. */
export function libraryFiles(files: StudioFile[], f: LibraryFilter): StudioFile[] {
  const words = f.words.trim().toLowerCase()
  return files
    .filter(
      (x) =>
        (f.kind === 'all' || fileKind(x.mime) === f.kind) &&
        (f.by === 'anyone' || x.uploadedBy === f.by) &&
        (f.piece === 'any' || (f.piece === 'yes') === (x.pieceId !== null)) &&
        (!words || x.name.toLowerCase().includes(words)),
    )
    .toSorted(SORTS[f.sort])
}

/** "2 KB" for "2.0 KB": a size without a needless decimal. */
const shortSize = (bytes: number) => fileSize(bytes).replace(/\.0 /, ' ').toLocaleUpperCase(language)

/** "1,284 FILES · 38 GB": how many files are shown and how big they are together. */
export function filesTotal(files: StudioFile[]): string {
  const n = files.length
  const count = t('helpers.libraryView.files', { count: n, number: formatNumber(n) })
  return n === 0 ? count : `${count} · ${shortSize(files.reduce((s, x) => s + x.size, 0))}`
}

/** Midnight of the day `d` falls on (ms). */
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** "TODAY · 41 MB", "YESTERDAY · 2 MB", "NOV 27 · 64 KB": when a file came and its size, on its card. */
export function fileMeta(file: StudioFile, now: Date): string {
  const at = new Date(file.createdAt)
  const days = Math.round((startOfDay(now) - startOfDay(at)) / 86_400_000)
  const when =
    days === 0
      ? t('helpers.libraryView.today')
      : days === 1
        ? t('helpers.libraryView.yesterday')
        : `${(MONTHS_SHORT[at.getMonth()] ?? '').toLocaleUpperCase(language)} ${at.getDate()}`
  return `${when} · ${shortSize(file.size)}`
}
