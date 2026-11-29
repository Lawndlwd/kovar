import { useParams } from 'react-router'

import { Page } from '../components/Page'
import { PageBody } from '../components/PageBody'
import { t } from '../i18n/t'
import { OpencodeConfig } from '../settings/OpencodeConfig'
import { Library } from './Library'
import { LibraryFile } from './LibraryFile'
import { OpencodeBar } from './OpencodeBar'
import { RestartBanner } from './RestartBanner'

// The AI's setup in one place: opencode.json plus the agents, commands and skills that live next to
// it in opencode's config folder. Every entry is a markdown file (frontmatter + body), edited with
// the same page editor as Files.

export function OpencodeView() {
  const { ws = '', '*': splat = '' } = useParams()
  const path = decodeURIComponent(splat)
  if (!path) return <Library ws={ws} />
  if (path === 'opencode.json')
    return (
      <Page bar={<OpencodeBar ws={ws} parts={['opencode.json']} title={t('common.opencodeJson')} />}>
        <PageBody className="page col g24">
          <RestartBanner />
          <OpencodeConfig />
        </PageBody>
      </Page>
    )
  return <LibraryFile key={path} ws={ws} path={path} />
}
