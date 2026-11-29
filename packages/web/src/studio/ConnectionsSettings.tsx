import { useQuery } from '@tanstack/react-query'

import { api } from '../api'
import { ago } from '../helpers/dates'
import { platformLabel } from '../helpers/studio'
import { checkpointList } from '../helpers/studioStats'
import { useNow } from '../hooks/useNow'
import { t, language } from '../i18n/t'
import type { StudioData } from '../types/studio'

/**
 * Where real numbers, files and agents come from, all read-only toward the platforms: an analytics
 * tool an agent reads (vidIQ, a platform's own stats…), each channel's accounts (matched by the links you paste), the S3 bucket and the agents.
 */
export function ConnectionsSettings({ ws, studio }: { ws: string; studio: StudioData }) {
  const now = useNow(60_000)
  const storage = useQuery({ queryKey: ['storage'], queryFn: api.storage }).data
  const keys = useQuery({ queryKey: ['studio', ws, 'agents'], queryFn: () => api.agentKeys(ws) }).data ?? []
  const lastCall = keys
    .map((k) => k.lastUsedAt)
    .filter((n): n is number => n !== null)
    .toSorted((a, b) => b - a)[0]
  return (
    <section className="col g16">
      <section className="dash-card con-main">
        <span className="row g12 wrap">
          <span className="con-glyph" aria-hidden="true">
            {t('studio.connectionsSettings.numbersGlyph')}
          </span>
          <span className="col grow" style={{ minWidth: 200 }}>
            <b className="con-name">{t('studio.connectionsSettings.realNumbers')}</b>
            <span className="dash-mono">{t('studio.connectionsSettings.readByAnAgent')}</span>
          </span>
          <span className="pchip live">{t('studio.connectionsSettings.readOnly')}</span>
        </span>
        <span className="con-kv">
          <span className="dash-k">{t('studio.connectionsSettings.kovarReads')}</span>
          <span>{t('studio.connectionsSettings.videoStatsViewsLikes')}</span>
          <span className="dash-k">{t('studio.connectionsSettings.kovarNeverUses')}</span>
          <span>{t('studio.connectionsSettings.anyToolSPublish')}</span>
          <span className="dash-k">{t('studio.connectionsSettings.when')}</span>
          <span>{t('studio.connectionsSettings.eachPostAtCheckpoints', { checkpoints: checkpointList() })}</span>
        </span>
      </section>

      <section className="mem-table" aria-label={t('studio.connectionsSettings.accountsPerChannel')}>
        <div className="con-row mem-row-h">
          <span>{t('common.channelCaps')}</span>
          <span>{t('studio.connectionsSettings.platform')}</span>
          <span>{t('studio.connectionsSettings.howAPostIs')}</span>
          <span>{t('studio.connectionsSettings.status')}</span>
        </div>
        {studio.channels.flatMap((c) =>
          c.platforms.map((p) => (
            <div key={`${c.id}:${p}`} className="con-row">
              <b dir="auto">{c.name}</b>
              <span>{platformLabel(p)}</span>
              <span className="mem-mail">{t('studio.connectionsSettings.byTheLinkPasted')}</span>
              <span className="pchip live con-state">{t('studio.connectionsSettings.reading')}</span>
            </div>
          )),
        )}
      </section>
      <span className="dash-note">{t('studio.connectionsSettings.aPostIsMatched')}</span>

      <div className="set-cards">
        <section className="set-storage con-card">
          <span className="row g8">
            <b className="grow">{t('studio.connectionsSettings.s3VideosImages')}</b>
            <span className="pchip live">
              {storage?.files === 's3'
                ? t('studio.connectionsSettings.connected')
                : t('studio.connectionsSettings.notSet')}
            </span>
          </span>
          <span className="small">
            {storage?.files === 's3'
              ? t('studio.connectionsSettings.bucketValue1PrivateUploads', { bucket: storage.bucket ?? '' })
              : t('studio.connectionsSettings.filesAreKeptOn')}
          </span>
          <span className="dash-mono">{t('studio.connectionsSettings.linksToPlayLast')}</span>
        </section>
        <section className="set-storage con-card">
          <span className="row g8">
            <b className="grow">{t('studio.connectionsSettings.agentsClaudeCodeAnd')}</b>
            <span className="pchip live">
              {keys.length
                ? t('studio.connectionsSettings.keys', { count: keys.length })
                : t('studio.connectionsSettings.noneYet')}
            </span>
          </span>
          <span className="small">{t('studio.connectionsSettings.workThroughKovarS')}</span>
          <span className="dash-mono">
            {lastCall
              ? t('studio.connectionsSettings.lastCallUppercase', {
                  when: ago(new Date(lastCall), now).toLocaleUpperCase(language),
                })
              : t('studio.connectionsSettings.noCallYet')}
          </span>
        </section>
      </div>
    </section>
  )
}
