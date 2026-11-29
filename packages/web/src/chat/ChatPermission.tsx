import type { PermissionRequest } from '@opencode/client'

import { Button } from '../components/Button'
import { t } from '../i18n/t'
import { IconAlert } from '../icons'

/** The AI asks before doing something its rules don't allow outright: once, always, or no. */
export function ChatPermission({
  request,
  onAnswer,
}: {
  request: PermissionRequest
  onAnswer: (decision: 'once' | 'always' | 'reject') => void
}) {
  return (
    <section className="chat-ask col g8" role="alertdialog" aria-label={t('chat.chatPermission.title')}>
      <span className="row g8">
        <IconAlert size={14} />
        <b className="small">{request.message ?? t('chat.chatPermission.wantsTo', { action: request.action })}</b>
      </span>
      {request.resources.length > 0 && (
        <ul className="chat-resources mono-s">
          {request.resources.map((r) => (
            <li key={r} dir="ltr">
              {r}
            </li>
          ))}
        </ul>
      )}
      <span className="row g8 wrap">
        <Button size="sm" onClick={() => onAnswer('once')}>
          {t('chat.chatPermission.allowOnce')}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onAnswer('always')}>
          {t('chat.chatPermission.alwaysAllow')}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onAnswer('reject')}>
          {t('chat.chatPermission.deny')}
        </Button>
      </span>
    </section>
  )
}
