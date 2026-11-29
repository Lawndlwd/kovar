import type { ComponentProps } from 'react'
import { Link } from 'react-router'

import { PageBar } from '../components/PageBar'
import { libraryUrl } from '../helpers/urls'
import { t, language } from '../i18n/t'

const NO_PARTS: string[] = []

/** The page bar of an OpenCode screen: "WORKSPACE / OPENCODE / …parts", the rest as any PageBar. */
export function OpencodeBar({
  ws,
  parts = NO_PARTS,
  ...bar
}: { ws: string; parts?: string[] } & Omit<ComponentProps<typeof PageBar>, 'path'>) {
  return (
    <PageBar
      path={[
        ws.toLocaleUpperCase(language),
        <Link key="oc" to={libraryUrl(ws)} className="pagebar-link">
          {t('opencode.opencodeBar.opencode')}
        </Link>,
        ...parts,
      ]}
      {...bar}
    />
  )
}
