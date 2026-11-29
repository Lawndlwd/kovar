import type { ReactNode } from 'react'

import { t } from '../i18n/t'

/** One agent on the Members page, as the design's tile: who and where, its state, what it may do. */
export function AgentCard({
  glyph,
  name,
  where,
  state,
  on,
  kind,
  can,
  never,
  access,
  children,
}: {
  glyph: string
  name: string
  where: string
  state: string
  on: boolean
  /** Its role, e.g. "Agent · Maker". */
  kind: string
  can: string
  never: string
  access: string
  /** Its actions. */
  children: ReactNode
}) {
  return (
    <section className="agent-card" aria-label={name}>
      <span className="agent-top">
        <span className="agent-glyph" aria-hidden="true">
          {glyph}
        </span>
        <span className="agent-who">
          <b dir="auto">{name}</b>
          <span className="agent-where">{where}</span>
        </span>
        <span className={`agent-state${on ? ' on' : ''}`}>{state}</span>
      </span>
      <span className="agent-facts">
        <span className="dash-k">{t('common.role')}</span>
        <span>{kind}</span>
        <span className="dash-k">{t('studio.agentCard.can')}</span>
        <span>{can}</span>
        <span className="dash-k">{t('studio.agentCard.never')}</span>
        <span>{never}</span>
        <span className="dash-k">{t('studio.agentCard.access')}</span>
        <span>{access}</span>
      </span>
      <span className="agent-actions">{children}</span>
    </section>
  )
}
