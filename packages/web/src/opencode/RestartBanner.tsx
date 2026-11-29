import { Button } from '../components/Button'
import { usePendingRestart } from '../hooks/usePendingRestart'
import { useRestart } from '../hooks/useRestart'
import { t } from '../i18n/t'
import { IconRetry } from '../icons'

export function RestartBanner() {
  const [pending] = usePendingRestart()
  const { busy, restart } = useRestart()
  if (!pending) return null
  return (
    <div className="card soft row between wrap g12 oc-banner" role="status">
      <span className="small">{t('opencode.restartBanner.savedTheAiServer')}</span>
      <Button size="sm" variant="primary" busy={busy} onClick={() => void restart()}>
        {!busy && <IconRetry size={12} />}
        {busy ? t('common.restarting') : t('opencode.restartBanner.restartAiServer')}
      </Button>
    </div>
  )
}
