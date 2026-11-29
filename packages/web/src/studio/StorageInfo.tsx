import { useQuery } from '@tanstack/react-query'

import { api } from '../api'
import { Trans } from '../components/Trans'
import { t } from '../i18n/t'

/** STORAGE: where the studio's pages, files and posts live, in plain words. */
export function StorageInfo() {
  const storage = useQuery({ queryKey: ['storage'], queryFn: api.storage }).data
  return (
    <section className="set-storage" aria-label={t('studio.storageInfo.storage')}>
      <span className="set-storage-k">{t('studio.storageInfo.storage2')}</span>
      <span className="muted">{t('studio.storageInfo.pagesLists')}</span>
      <span>{t('studio.storageInfo.inKovarSDatabase')}</span>
      <span className="muted">{t('studio.storageInfo.videosImages')}</span>
      <span>
        {storage?.files === 's3' ? (
          <Trans
            k="studio.storageInfo.bucket"
            params={{ bucket: storage.bucket ?? '' }}
            tags={{ b: (c) => <b>{c}</b> }}
          />
        ) : (
          t('studio.storageInfo.onThisServerS')
        )}
      </span>
      <span className="muted">{t('studio.storageInfo.posting')}</span>
      <span>{t('studio.storageInfo.neverByKovarYou')}</span>
    </section>
  )
}
