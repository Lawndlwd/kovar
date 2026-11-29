import { useState } from 'react'

import { useConfirm, useToast } from '../components/Dialog'
import { TextButton } from '../components/TextButton'
import { errorMessage } from '../helpers/format'
import { ROLE_LABEL } from '../helpers/studio'
import { useInvites } from '../hooks/useInvites'
import { displayLocale, t } from '../i18n/t'
import type { InviteResult, PendingInvite } from '../types/mail'
import { InviteLink } from './InviteLink'

const who = (i: PendingInvite) => i.name || i.email || t('settings.pendingInvites.someoneLinkOnly')
const where = (i: PendingInvite) =>
  i.role === 'admin'
    ? t('settings.pendingInvites.admin')
    : `${i.workspace ?? '?'} · ${i.studioRole ? ROLE_LABEL[i.studioRole] : t('settings.pendingInvites.member')}`
const day = (ms: number) => new Date(ms).toLocaleDateString(displayLocale, { day: 'numeric', month: 'short' })

/** Invites not accepted yet (owners): resend one (a new link, emailed again) or revoke it. */
export function PendingInvites() {
  const { list, resend, revoke } = useInvites()
  const toast = useToast()
  const confirm = useConfirm()
  const [renewed, setRenewed] = useState<InviteResult | null>(null)
  const invites = list.data ?? []
  if (renewed) return <InviteLink result={renewed} onDone={() => setRenewed(null)} />
  if (!invites.length) return null

  const again = async (i: PendingInvite) => {
    try {
      const r = await resend.mutateAsync(i.id)
      if (r.sent) toast(t('settings.pendingInvites.sentAgainToValue1', { email: r.email ?? '' }))
      setRenewed(r)
    } catch (err) {
      toast(errorMessage(err), 'bad')
    }
  }
  const cancel = async (i: PendingInvite) => {
    const ok = await confirm({
      title: t('settings.pendingInvites.revokeTheInviteFor', { who: who(i) }),
      body: t('settings.pendingInvites.itsLinkStopsWorking'),
      confirmLabel: t('settings.pendingInvites.revoke'),
      destructive: true,
    })
    if (ok) await revoke.mutateAsync(i.id)
  }

  return (
    <div className="col">
      <span className="flabel">{t('settings.pendingInvites.waitingToJoin')}</span>
      {invites.map((i) => (
        <div key={i.id} className="row between g12 mail-row">
          <div className="col g2" style={{ minWidth: 0 }}>
            <span className="trunc">{who(i)}</span>
            <span className="small muted trunc">
              {where(i)} ·{' '}
              {i.sentAt
                ? t('settings.pendingInvites.emailedDay', { day: day(i.sentAt) })
                : t('settings.pendingInvites.linkOnly')}
              {t('settings.pendingInvites.untilDay', { day: day(i.expiresAt) })}
            </span>
          </div>
          <div className="row g8">
            <TextButton onClick={() => void again(i)}>
              [{i.email ? t('settings.pendingInvites.sendAgain') : t('settings.pendingInvites.newLink')}]
            </TextButton>
            <TextButton onClick={() => void cancel(i)}>{t('settings.pendingInvites.revoke2')}</TextButton>
          </div>
        </div>
      ))}
    </div>
  )
}
