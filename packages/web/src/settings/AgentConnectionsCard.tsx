import { useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '../api'
import { Card } from '../components/Card'
import { useConfirm, useToast } from '../components/Dialog'
import { Trans } from '../components/Trans'
import { ACCESS_LABEL } from '../helpers/agents'
import { errorMessage } from '../helpers/format'
import { t } from '../i18n/t'
import { AgentConnectionRow } from './AgentConnectionRow'

/**
 * The agents you signed in with `kovar login` (Claude Code, Codex…): each acts as you, within what
 * you allowed, until it expires or you revoke it here. What each one wrote is listed under it.
 */
export function AgentConnectionsCard() {
  const qc = useQueryClient()
  const confirm = useConfirm()
  const toast = useToast()
  const agents = useQuery({ queryKey: ['auth', 'agents'], queryFn: api.myAgents })
  const login = `npx kovar-cli login ${window.location.origin}`

  const revoke = async (id: string, name: string) => {
    const ok = await confirm({
      title: t('settings.agentConnectionsCard.revokeName', { name }),
      body: t('settings.agentConnectionsCard.itStopsAtOnce'),
      confirmLabel: t('settings.agentConnectionsCard.revoke'),
      destructive: true,
    })
    if (!ok) return
    try {
      await api.revokeMyAgent(id)
      toast(t('settings.agentConnectionsCard.revoked'))
    } catch (err) {
      toast(errorMessage(err), 'bad')
    } finally {
      await qc.invalidateQueries({ queryKey: ['auth', 'agents'] })
    }
  }

  return (
    <Card title={t('settings.agentConnectionsCard.agents')} meta={t('settings.agentConnectionsCard.signedInAsYou')}>
      <div className="col g12">
        {agents.error && <span className="danger-t small">{agents.error.message}</span>}
        {agents.data?.length === 0 && <span className="help">{t('settings.agentConnectionsCard.noAgentYet')}</span>}
        {agents.data?.map((a) => (
          <AgentConnectionRow
            key={a.id}
            name={a.name}
            facts={`${ACCESS_LABEL[a.access]} · ${a.studioName ?? t('settings.agentConnectionsCard.allYourStudios')}${a.ai ? ` · ${t('settings.agentConnectionsCard.ai')}` : ''}`}
            expiresAt={a.expiresAt}
            lastUsedAt={a.lastUsedAt}
            activity={a.activity}
            onRevoke={() => void revoke(a.id, a.name)}
          />
        ))}
        <span className="help">
          <Trans
            k="settings.agentConnectionsCard.toConnect"
            params={{ command: login }}
            tags={{ code: (c) => <code>{c}</code> }}
          />
        </span>
      </div>
    </Card>
  )
}
