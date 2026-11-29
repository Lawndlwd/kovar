import { api } from '../api'
import { t } from '../i18n/t'
import type { StudioFile, UploadTarget } from '../types/studio'

/** Sends `body` to an upload target, reporting progress (0–1). Resolves when the target accepted it. */
export type Put = (target: UploadTarget, body: Blob, onProgress: (done: number) => void) => Promise<void>

/** PUT with upload progress (fetch can't report it). */
const xhrPut: Put = (target, body, onProgress) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(target.method, target.url)
    for (const [k, v] of Object.entries(target.headers)) xhr.setRequestHeader(k, v)
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total)
    })
    xhr.addEventListener('load', () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(
            new Error(
              xhr.status === 413
                ? t('helpers.upload.tooBig')
                : t('helpers.upload.failedStatus', { status: xhr.status }),
            ),
          ),
    )
    xhr.addEventListener('error', () => reject(new Error(t('helpers.upload.connectionDropped'))))
    xhr.send(body)
  })

/**
 * Puts a file in the studio's Library (for a piece or a folder): the API says where the bytes go
 * (the bucket, or this server), they are sent there, then the API checks they arrived.
 */
export async function uploadFile(
  ws: string,
  file: File,
  where: { pieceId?: string | null; folderId?: string | null },
  onProgress: (done: number) => void,
  put: Put = xhrPut,
): Promise<StudioFile> {
  const { file: made, upload } = await api.createFile(ws, {
    name: file.name,
    mime: file.type,
    size: file.size,
    ...where,
  })
  await put(upload, file, onProgress)
  return api.fileDone(ws, made.id)
}

/** Kinds the Library filters by. */
export type FileKind = 'video' | 'image' | 'audio' | 'doc' | 'other'

export function fileKind(mime: string): FileKind {
  if (mime.startsWith('video/')) return 'video'
  if (mime.startsWith('image/')) return 'image'
  if (mime.startsWith('audio/')) return 'audio'
  if (mime === 'application/pdf' || mime.startsWith('text/') || mime.includes('document') || mime.includes('sheet'))
    return 'doc'
  return 'other'
}

/** What stands for a piece in a preview: its first video (the cut, as the piece page plays it), else its first image. */
export const coverFile = (files: StudioFile[]) =>
  files.find((f) => fileKind(f.mime) === 'video') ?? files.find((f) => fileKind(f.mime) === 'image')

/** "41 MB" */
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let n = bytes / 1024
  let i = 0
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i++
  }
  return `${n < 10 ? n.toFixed(1) : Math.round(n)} ${units[i]}`
}

/** Markdown for a file dropped in a page: pictures show, anything else is a link. */
export function fileMarkdown(ws: string, f: StudioFile): string {
  const url = api.fileUrl(ws, f.id)
  const label = f.name.replaceAll(/[[\]]/g, '')
  return fileKind(f.mime) === 'image' ? `![${label}](${url})` : `[${label}](${url})`
}
