import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { ButtonLink } from '../components/ButtonLink'
import { useConfirm, useToast } from '../components/Dialog'
import { Field } from '../components/Field'
import { Modal } from '../components/Modal'
import { TextButton } from '../components/TextButton'
import { TextInput } from '../components/TextInput'
import { Trans } from '../components/Trans'
import { ago } from '../helpers/dates'
import { agentGlyph } from '../helpers/members'
import { wsUrl } from '../helpers/urls'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t, language } from '../i18n/t'
import type { AgentKey } from '../types/studio'
import { AgentCard } from './AgentCard'

/** The command that gives Claude Code the studio tools, with a fresh key. */
const setupCommand = (origin: string, token: string) =>
  `claude mcp add kovar-studio --env KOVAR_URL=${origin} --env KOVAR_AGENT_KEY=${token} -- node /path/to/kovar/packages/jobs/dist/studio-mcp.js`

/**
 * The studio's agents, as the design's tiles: kovar's own AI (works as @ai, no key) and each agent
 * working from elsewhere (Claude Code on a Mac) with its own key and handle. A token is shown once.
 */
export function AgentsSettings({ ws }: { ws: string }) {
  const keys = useQuery({ queryKey: ['studio', ws, 'agents'], queryFn: () => api.agentKeys(ws) }).data ?? []
  const write = useStudioWrite(ws)
  const confirm = useConfirm()
  const toast = useToast()
  const [name, setName] = useState(t('studio.agentsSettings.defaultName'))
  const [handle, setHandle] = useState('claude-code')
  const [made, setMade] = useState<{ name: string; token: string; renewed: boolean } | null>(null)
  const command = made ? setupCommand(window.location.origin, made.token) : ''

  const create = async () => {
    const out = await write.run(() => api.addAgentKey(ws, name.trim(), handle.trim()))
    if (out) setMade({ name: out.key.name, token: out.token, renewed: false })
  }
  /** A fresh token for the same agent: the new key first, then the old one stops working. */
  const renew = async (k: AgentKey) => {
    const ok = await confirm({
      title: t('studio.agentsSettings.aNewTokenFor', { name: k.name }),
      body: t('studio.agentsSettings.theOldTokenStops'),
      confirmLabel: t('studio.agentsSettings.makeANewToken'),
    })
    if (!ok) return
    const out = await write.run(async () => {
      const fresh = await api.addAgentKey(ws, k.name, k.handle)
      await api.revokeAgentKey(ws, k.id)
      return fresh
    })
    if (out) setMade({ name: out.key.name, token: out.token, renewed: true })
  }
  const revoke = async (id: string, keyName: string) => {
    const ok = await confirm({
      title: t('studio.agentsSettings.revokeTheKeyOf', { keyName }),
      body: t('studio.agentsSettings.itStopsWorkingAt'),
      confirmLabel: t('studio.agentsSettings.revoke'),
      destructive: true,
    })
    if (ok)
      await write.run(async () => {
        await api.revokeAgentKey(ws, id)
        return true
      })
  }

  return (
    <section className="col g12">
      <div className="agent-grid">
        <AgentCard
          glyph={t('common.ai')}
          name={t('studio.agentsSettings.kovarAiChat')}
          where={t('studio.agentsSettings.builtInOpencodeAi')}
          state={t('studio.agentsSettings.on')}
          on
          kind={t('studio.agentsSettings.assistant')}
          can={t('studio.agentsSettings.findAndReadPieces')}
          never={t('studio.agentsSettings.approveMoveAPiece')}
          access={t('studio.agentsSettings.allChannels')}
        >
          <ButtonLink size="sm" className="pv-btn" to={wsUrl(ws, 'chat')}>
            {t('studio.agentsSettings.openChat')}
          </ButtonLink>
          <ButtonLink size="sm" className="agent-link" to={wsUrl(ws, 'jobs')}>
            {t('studio.agentsSettings.activity')}
          </ButtonLink>
        </AgentCard>
        {keys.map((k) => (
          <AgentCard
            key={k.id}
            glyph={agentGlyph(k.name)}
            name={k.name}
            where={t('studio.agentsSettings.mcpOverHttps', { handle: k.handle.toLocaleUpperCase(language) })}
            state={
              k.lastUsedAt
                ? t('studio.agentsSettings.used', { ago: ago(new Date(k.lastUsedAt)).toLocaleUpperCase(language) })
                : t('studio.agentsSettings.notUsedYet')
            }
            on={k.lastUsedAt !== null}
            kind={t('studio.agentsSettings.maker')}
            can={t('studio.agentsSettings.readAndWritePages')}
            never={t('studio.agentsSettings.approveAReviewStep')}
            access={t('studio.agentsSettings.allChannels')}
          >
            <Button size="sm" className="pv-btn" busy={write.busy} onClick={() => void renew(k)}>
              {t('studio.agentsSettings.newToken')}
            </Button>
            <TextButton className="mem-revoke" onClick={() => void revoke(k.id, k.name)}>
              {t('studio.agentsSettings.revoke2')}
            </TextButton>
          </AgentCard>
        ))}
      </div>
      {made && (
        <Modal
          kicker={t('studio.agentsSettings.uppercaseAgentMaker', { name: made.name.toLocaleUpperCase(language) })}
          title={t('studio.agentsSettings.newToken2')}
          onClose={() => setMade(null)}
          actions={
            <Button variant="primary" onClick={() => setMade(null)}>
              {t('studio.agentsSettings.iCopiedIt')}
            </Button>
          }
        >
          <div role="alert" className="token-alert">
            {t('studio.agentsSettings.copyItNowIt')}
            {made.renewed ? t('studio.agentsSettings.theOldTokenFor') : ''}
          </div>
          <span className="token-box">
            <code className="token-code">{command}</code>
            <Button
              size="sm"
              className="pv-btn"
              onClick={() => {
                void navigator.clipboard.writeText(command)
                toast(t('common.copied'))
              }}
            >
              {t('studio.agentsSettings.copy')}
            </Button>
          </span>
          <span className="modal-note">
            <Trans k="studio.agentsSettings.runIt" tags={{ code: (c) => <code>{c}</code> }} />
          </span>
        </Modal>
      )}
      <form
        className="studio-box row g12 wrap studio-fields"
        onSubmit={(e) => {
          e.preventDefault()
          void create()
        }}
      >
        <Field label={t('studio.agentsSettings.whereItRuns')} style={{ flex: '2 1 200px' }}>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field
          label={t('studio.agentsSettings.handle')}
          help={t('studio.agentsSettings.howItSignsAnd')}
          style={{ flex: '1 1 140px' }}
        >
          <TextInput mono value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase())} />
        </Field>
        <Button
          type="submit"
          variant="primary"
          className="self-end"
          busy={write.busy}
          disabled={!name.trim() || !handle.trim()}
        >
          {t('studio.agentsSettings.makeAKey')}
        </Button>
      </form>
    </section>
  )
}
