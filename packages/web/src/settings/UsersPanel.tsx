import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { useConfirm, useToast } from '../components/Dialog'
import { Select } from '../components/Select'
import { useMail } from '../hooks/useMail'
import { useCurrentUser, useDeleteUser, useUpdateUser, useUsers } from '../hooks/useUsers'
import { t } from '../i18n/t'
import type { User } from '../types/auth'
import { InviteForm } from './InviteForm'
import { PendingInvites } from './PendingInvites'

const ROLE_OPTIONS = [
  { value: 'admin' as const, label: t('settings.usersPanel.admin') },
  { value: 'member' as const, label: t('common.member') },
  { value: 'viewer' as const, label: t('settings.usersPanel.viewer') },
]

function UserRow({ user, isMe }: { user: User; isMe: boolean }) {
  const confirm = useConfirm()
  const toast = useToast()
  const updateUser = useUpdateUser()
  const deleteUser = useDeleteUser()

  const remove = async () => {
    const ok = await confirm({
      title: t('settings.usersPanel.removeName', { name: user.name }),
      body: t('settings.usersPanel.theyWillLoseAccess'),
      confirmLabel: t('common.remove'),
      destructive: true,
    })
    if (!ok) return
    try {
      await deleteUser.mutateAsync(user.id)
      toast(t('settings.usersPanel.userRemoved'))
    } catch (err) {
      toast(err instanceof Error ? err.message : t('settings.usersPanel.failedToRemoveUser'), 'bad')
    }
  }

  const changeRole = async (role: string) => {
    try {
      await updateUser.mutateAsync({ id: user.id, patch: { role } })
      toast(t('settings.usersPanel.nameIsNowRole', { name: user.name, role }))
    } catch (err) {
      toast(err instanceof Error ? err.message : t('settings.usersPanel.failedToChangeRole'), 'bad')
    }
  }

  return (
    <div className="row between g8" style={{ padding: 'var(--sp-2) 0' }}>
      <div className="col" style={{ minWidth: 0 }}>
        <span className="trunc">
          {user.name}
          {isMe && <span className="muted">{t('settings.usersPanel.you')}</span>}
        </span>
        {user.email && <span className="small muted trunc">{user.email}</span>}
      </div>
      {user.role === 'owner' ? (
        <span className="chip">{t('settings.usersPanel.owner')}</span>
      ) : (
        <div className="row g8">
          <Select
            compact
            value={user.role}
            options={ROLE_OPTIONS}
            onChange={changeRole}
            ariaLabel={t('settings.usersPanel.roleForName', { name: user.name })}
          />
          <Button size="sm" variant="danger" onClick={() => void remove()}>
            {t('common.remove')}
          </Button>
        </div>
      )}
    </div>
  )
}

export function UsersPanel() {
  const users = useUsers()
  const me = useCurrentUser()
  const owner = me?.role === 'owner'
  const mail = useMail(owner).settings.data

  return (
    <Card
      title={t('settings.usersPanel.team')}
      meta={t('settings.usersPanel.value1Members', { count: users.data?.length ?? '…' })}
    >
      <div className="col g16">
        <div className="col">
          <span className="flabel">{t('settings.usersPanel.members')}</span>
          {users.data?.map((u) => (
            <UserRow key={u.id} user={u} isMe={u.id === me?.id} />
          ))}
          {users.isLoading && <div className="skel" style={{ height: 40 }} />}
        </div>

        {owner && (
          <>
            <PendingInvites />
            <div className="col g8">
              <span className="flabel">{t('settings.usersPanel.inviteSomeone')}</span>
              <InviteForm canEmail={mail?.configured ?? false} />
            </div>
          </>
        )}
      </div>
    </Card>
  )
}
