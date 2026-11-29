import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'

import { api } from '../api'
import { Page } from '../components/Page'
import { PageBody } from '../components/PageBody'
import { Trans } from '../components/Trans'
import { libraryUrl } from '../helpers/urls'
import { useInlineEntries } from '../hooks/useInlineEntries'
import { t } from '../i18n/t'
import { IconFile } from '../icons'
import { Health } from './Health'
import { KINDS } from './kinds'
import { KindSection } from './KindSection'
import { OpencodeBar } from './OpencodeBar'
import { RestartBanner } from './RestartBanner'

export function Library({ ws }: { ws: string }) {
  const { data, error } = useQuery({ queryKey: ['opencode-library'], queryFn: api.opencodeLibrary })
  const inline = useInlineEntries()

  return (
    <Page
      bar={
        <OpencodeBar
          ws={ws}
          tags={<Health />}
          title={t('opencode.library.opencode')}
          sub={<Trans k="opencode.library.lede" tags={{ b: (c) => <b>{c}</b> }} />}
          aside={data && <span className="mono-s muted">{data.dir}/</span>}
        />
      }
    >
      <PageBody className="page col g24">
        <RestartBanner />
        {error && <p className="help err">{error.message}</p>}

        <section className="card" aria-label={t('opencode.library.config2')}>
          <div className="card-h">
            <span className="t">{t('opencode.library.config2')}</span>
            <span className="m">{t('opencode.library.modelsProvidersMcpServers')}</span>
          </div>
          <Link to={libraryUrl(ws, 'opencode.json')} className="oc-row">
            <IconFile size={14} />
            <span className="grow col" style={{ minWidth: 0 }}>
              <span className="oc-name">{t('common.opencodeJson')}</span>
              <span className="small muted trunc">{t('opencode.library.theAiServerS')}</span>
            </span>
            <span className="mono-s muted">{t('opencode.library.edit')}</span>
          </Link>
        </section>

        {KINDS.map((k) => (
          <KindSection
            key={k.kind}
            ws={ws}
            spec={k}
            items={(data?.items ?? []).filter((i) => i.kind === k.kind)}
            inline={inline[k.kind]}
            loading={!data && !error}
          />
        ))}
      </PageBody>
    </Page>
  )
}
