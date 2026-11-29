import { fileSize } from '../helpers/upload'
import type { Uploading } from '../hooks/useUploads'
import { t } from '../i18n/t'

/** Files on their way, as the design's upload rows: name, size, how far, and a bar. */
export function UploadProgress({ uploading }: { uploading: Uploading[] }) {
  if (uploading.length === 0) return null
  return (
    <ul className="up-list" aria-label={t('studio.uploadProgress.uploading')}>
      {uploading.map((u) => {
        const pct = Math.round(u.done * 100)
        return (
          <li key={u.key} className="up-row">
            <span className="up-head">
              <span className="up-name" dir="auto">
                {u.name}
              </span>
              <span className="up-size">{fileSize(u.size)}</span>
              <span className="up-state">
                {pct >= 100 ? t('studio.uploadProgress.saving') : t('studio.uploadProgress.uploadingPct', { pct })}
              </span>
            </span>
            <span className="up-bar" role="progressbar" aria-valuenow={pct} aria-label={u.name}>
              <span style={{ width: `${pct}%` }} />
            </span>
          </li>
        )
      })}
    </ul>
  )
}
