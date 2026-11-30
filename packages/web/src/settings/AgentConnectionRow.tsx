import { TextButton } from '../components/TextButton'
import { activityLabel } from '../helpers/agents'
import { ago, dayLabel } from '../helpers/dates'
import { t } from '../i18n/t'
import type { AgentActivity } from '../types/agents'

/** One signed-in agent: its name, what it may do and where, until when, what it did lately; revoke. */
export function AgentConnectionRow({
  name,
  facts,
  expiresAt,
  lastUsedAt,
  activity,
  onRevoke,
}: {
  name: string
  /** "Agent · All your studios", or "Sam · Agent". */
  facts: string
  expiresAt: number
  lastUsedAt: number | null
  activity: AgentActivity[]
  onRevoke: () => void
}) {
  return (
    <div className="col g4 agent-conn">
      <div className="lr">
        <b className="grow trunc" dir="auto">
          {name}
        </b>
        <span className="mono-s muted">
          {lastUsedAt
            ? t('settings.agentConnectionRow.usedAgo', { ago: ago(new Date(lastUsedAt)) })
            : t('settings.agentConnectionRow.notUsedYet')}
        </span>
        <TextButton className="danger-t" onClick={onRevoke}>
          {t('settings.agentConnectionRow.revoke')}
        </TextButton>
      </div>
      <span className="help">
        {t('settings.agentConnectionRow.factsUntil', { facts, until: dayLabel(new Date(expiresAt)) })}
      </span>
      {activity.length > 0 && (
        <ul className="agent-conn-log" aria-label={t('settings.agentConnectionRow.whatItDid')}>
          {activity.slice(0, 5).map((a) => (
            <li key={a.id} className={a.status >= 400 ? 'danger-t' : ''}>
              <span className="mono-s muted">{ago(new Date(a.createdAt))}</span> {activityLabel(a)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
