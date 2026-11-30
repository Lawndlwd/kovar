import { useQuery } from '@tanstack/react-query'

import { api } from '../api'
import { useConfirm } from '../components/Dialog'
import { Trans } from '../components/Trans'
import { ROLE_LABEL } from '../helpers/studio'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import { AgentConnectionRow } from '../settings/AgentConnectionRow'

/**
 * The agents members signed in (`kovar login`) that reach this studio: who each acts as, its role
 * here, what it did here. Revoking one ends its sign-in everywhere.
 */
export function StudioConnections({ ws }: { ws: string }) {
  const list = useQuery({ queryKey: ['studio', ws, 'connections'], queryFn: () => api.studioConnections(ws) })
  const write = useStudioWrite(ws)
  const confirm = useConfirm()

  const revoke = async (id: string, name: string, member: string) => {
    const ok = await confirm({
      title: t('studio.studioConnections.revokeName', { name, member }),
      body: t('studio.studioConnections.itStopsEverywhere'),
      confirmLabel: t('studio.studioConnections.revoke'),
      destructive: true,
    })
    if (ok)
      await write.run(async () => {
        await api.revokeStudioConnection(ws, id)
        return true
      })
  }

  return (
    <section className="studio-box col g12">
      {list.error && <span className="danger-t small">{list.error.message}</span>}
      {list.data?.length === 0 && <span className="help">{t('studio.studioConnections.none')}</span>}
      {list.data?.map((c) => (
        <AgentConnectionRow
          key={c.id}
          name={c.name}
          facts={`${c.member.name} · ${ROLE_LABEL[c.role]}`}
          expiresAt={c.expiresAt}
          lastUsedAt={c.lastUsedAt}
          activity={c.activity}
          onRevoke={() => void revoke(c.id, c.name, c.member.name)}
        />
      ))}
      <span className="help">
        <Trans
          k="studio.studioConnections.howToConnect"
          params={{ command: `npx kovar-cli login ${window.location.origin}` }}
          tags={{ code: (c) => <code>{c}</code> }}
        />
      </span>
    </section>
  )
}
