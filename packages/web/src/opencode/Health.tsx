import { useQuery } from '@tanstack/react-query'

import { api } from '../api'
import { Button } from '../components/Button'
import { StatusBadge } from '../components/StatusBadge'
import { useRestart } from '../hooks/useRestart'
import { t } from '../i18n/t'
import { IconRetry } from '../icons'

export function Health() {
  const health = useQuery({ queryKey: ['opencode-health'], queryFn: api.opencodeHealth, refetchInterval: 10_000 })
  const { busy, restart } = useRestart()
  const h = health.data
  return (
    <span className="row g8">
      {h?.healthy ? (
        <StatusBadge state="ok">
          {t('common.running')}
          {h.version ? t('opencode.health.vVersion', { version: h.version }) : ''}
        </StatusBadge>
      ) : health.isLoading ? (
        <StatusBadge state="scheduled">{t('opencode.health.checking')}</StatusBadge>
      ) : (
        <StatusBadge state="failed">{t('opencode.health.unreachable')}</StatusBadge>
      )}
      <Button size="sm" variant="soft" busy={busy} onClick={() => void restart()}>
        {!busy && <IconRetry size={12} />}
        {busy ? t('common.restarting') : t('opencode.health.restart')}
      </Button>
    </span>
  )
}
