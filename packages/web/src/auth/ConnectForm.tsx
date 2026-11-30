import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { ChoiceCards } from '../components/ChoiceCards'
import { Segmented } from '../components/Segmented'
import { Select } from '../components/Select'
import { TextInput } from '../components/TextInput'
import { Toggle } from '../components/Toggle'
import { ACCESS_HINT, ACCESS_LABEL, AGENT_DAYS } from '../helpers/agents'
import { ago } from '../helpers/dates'
import { errorMessage } from '../helpers/format'
import { ROLE_LABEL } from '../helpers/studio'
import { t } from '../i18n/t'
import type { AgentAccess, AgentGrant, AgentRequest } from '../types/agents'

/** Every studio you are in, as the studio choice. */
const ALL = '*'

/**
 * Approving an agent that asked to sign in: its code to compare with the terminal, where the request
 * came from, and what you let it do as you (where, how much, for how long). Approve or decline.
 */
export function ConnectForm({
  code,
  request,
  onDone,
}: {
  code: string
  request: AgentRequest
  onDone: (outcome: 'approved' | 'denied', name: string) => void
}) {
  const [name, setName] = useState(request.client)
  const [studio, setStudio] = useState<string>(request.studios.length === 1 ? (request.studios[0]?.id ?? ALL) : ALL)
  const [access, setAccess] = useState<AgentAccess>('agent')
  const [days, setDays] = useState<AgentGrant['days']>(30)
  const [ai, setAi] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const act = async (outcome: 'approved' | 'denied') => {
    setBusy(true)
    setErr('')
    try {
      if (outcome === 'approved')
        await api.approveAgent(code, { name: name.trim(), studioId: studio === ALL ? null : studio, access, ai, days })
      else await api.denyAgent(code)
      onDone(outcome, name.trim())
    } catch (caught) {
      setErr(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="join-form"
      onSubmit={(e) => {
        e.preventDefault()
        void act('approved')
      }}
    >
      <h1 className="join-h small">{t('auth.connectForm.letItWorkAsYou', { client: request.client })}</h1>
      <div className="join-facts">
        <span className="dash-k">{t('auth.connectForm.code')}</span>
        <span className="connect-code">{request.userCode}</span>
        <span className="dash-k">{t('auth.connectForm.from')}</span>
        <span className="mono-s">{request.ip}</span>
        <span className="dash-k">{t('auth.connectForm.asked')}</span>
        <span>{ago(new Date(request.createdAt))}</span>
      </div>
      <span role="note" className={`join-p small${request.sameAddress ? '' : ' danger-t'}`}>
        {request.sameAddress ? t('auth.connectForm.onlyApprove') : t('auth.connectForm.otherAddress')}
      </span>
      <label className="join-field">
        <span className="dash-k">{t('auth.connectForm.name')}</span>
        <TextInput className="join-input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="join-field">
        <span className="dash-k">{t('auth.connectForm.where')}</span>
        <Select
          ariaLabel={t('auth.connectForm.where')}
          value={studio}
          onChange={setStudio}
          options={[
            { value: ALL, label: t('auth.connectForm.allMyStudios') },
            ...request.studios.map((s) => ({ value: s.id, label: `${s.name} · ${ROLE_LABEL[s.role]}`, text: s.name })),
          ]}
        />
      </div>
      <ChoiceCards
        label={t('auth.connectForm.whatItMayDo')}
        value={access}
        onChange={setAccess}
        options={(['agent', 'member', 'read'] as const).map((a) => ({
          value: a,
          name: ACCESS_LABEL[a],
          desc: ACCESS_HINT[a],
        }))}
      />
      <div className="join-field">
        <span className="dash-k">{t('auth.connectForm.forHowLong')}</span>
        <Segmented
          label={t('auth.connectForm.forHowLong')}
          value={String(days)}
          onChange={(v) => setDays(AGENT_DAYS.find((d) => String(d) === v) ?? 30)}
          options={AGENT_DAYS.map((d) => ({ value: String(d), label: t('auth.connectForm.days', { count: d }) }))}
        />
      </div>
      {request.ai && (
        <div className="row g12 connect-ai">
          <Toggle checked={ai} onChange={setAi} label={t('auth.connectForm.aiMemoryAndJobs')} />
          <span className="col g4">
            <b>{t('auth.connectForm.aiMemoryAndJobs')}</b>
            <span className="join-p small">{t('auth.connectForm.aiHint')}</span>
          </span>
        </div>
      )}
      {err && <span className="danger-t small">{err}</span>}
      <Button type="submit" variant="primary" className="join-go" busy={busy} disabled={!name.trim()}>
        {t('auth.connectForm.approve')}
      </Button>
      <Button className="join-alt" busy={busy} onClick={() => void act('denied')}>
        {t('auth.connectForm.decline')}
      </Button>
      <span className="join-p small">{t('auth.connectForm.revokeAnyTime')}</span>
    </form>
  )
}
