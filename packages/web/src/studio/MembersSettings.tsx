import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { useConfirm, useToast } from '../components/Dialog'
import { Select } from '../components/Select'
import { TextButton } from '../components/TextButton'
import { ROLE_LABEL } from '../helpers/studio'
import { useInvites } from '../hooks/useInvites'
import { useNow } from '../hooks/useNow'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { useCurrentUser } from '../hooks/useUsers'
import { t } from '../i18n/t'
import type { Member, StudioData, StudioRole } from '../types/studio'
import { MemberRow } from './MemberRow'

const ROLES: StudioRole[] = ['owner', 'producer', 'reviewer', 'viewer']

/**
 * Who works in the studio, as the design's table: each person, their role, what they see (every
 * channel, or the ones ticked) and a menu to remove them; then invites still waiting, and someone
 * already in kovar to add. kovar's owners and admins own every studio.
 */
export function MembersSettings({ ws, studio }: { ws: string; studio: StudioData }) {
  const people = useQuery({ queryKey: ['studio', ws, 'people'], queryFn: () => api.studioPeople(ws) }).data ?? []
  const me = useCurrentUser()
  const invites = useInvites(me?.role === 'owner')
  const write = useStudioWrite(ws)
  const confirm = useConfirm()
  const toast = useToast()
  const [adding, setAdding] = useState<string | undefined>()
  const [role, setRole] = useState<StudioRole>('producer')
  const now = useNow(60_000)
  const kovar = (userId: string) => people.find((p) => p.id === userId)
  const outside = people.filter((p) => !studio.members.some((m) => m.userId === p.id))
  const pending = (invites.list.data ?? []).filter((i) => i.workspace === ws)
  const save = (m: Member, patch: { role?: StudioRole; channels?: string[] }) =>
    void write.run(async () => {
      await api.setMember(ws, m.userId, patch.role ?? m.role, patch.channels ?? m.channels)
      return true
    })
  const remove = async (m: Member) => {
    const ok = await confirm({
      title: t('studio.membersSettings.removeNameFromThe', { name: m.name }),
      body: t('studio.membersSettings.theyKeepTheirKovar'),
      confirmLabel: t('common.remove'),
      destructive: true,
    })
    if (ok)
      await write.run(async () => {
        await api.removeMember(ws, m.userId)
        return true
      })
  }

  return (
    <section className="col g16">
      <div className="mem-table">
        <div className="mem-row mem-row-h">
          <span>{t('studio.membersSettings.person')}</span>
          <span>{t('common.role')}</span>
          <span>{t('studio.membersSettings.sees')}</span>
          <span>{t('studio.membersSettings.passkeys')}</span>
          <span>{t('studio.membersSettings.lastSeen')}</span>
          <span />
        </div>
        {studio.members.map((m) => (
          <MemberRow
            key={m.userId}
            member={m}
            user={kovar(m.userId)}
            channels={studio.channels}
            now={now}
            onSave={(patch) => save(m, patch)}
            onRemove={() => void remove(m)}
          />
        ))}
        {pending.map((i) => (
          <div key={i.id} className="mem-pending">
            <span className="dash-k">{t('studio.membersSettings.pendingInvite')}</span>
            <span>
              {i.studioRole ? ROLE_LABEL[i.studioRole] : t('common.member')}
              {i.email || i.name ? ` · ${i.name ?? i.email}` : ''}
              {t('studio.membersSettings.linkExpiresInMax', {
                max: Math.max(1, Math.ceil((i.expiresAt - now.getTime()) / 86_400_000)),
              })}
            </span>
            <span className="grow" />
            <Button
              size="sm"
              className="pv-btn"
              title={t('studio.membersSettings.makesANewLink')}
              onClick={() =>
                void invites.resend.mutateAsync(i.id).then((r) => {
                  void navigator.clipboard.writeText(r.link)
                  toast(
                    r.sent ? t('studio.membersSettings.sentAgainAndThe') : t('studio.membersSettings.newLinkCopied'),
                  )
                  return r
                })
              }
            >
              {t('studio.membersSettings.copyLink')}
            </Button>
            <TextButton className="mem-revoke" onClick={() => void invites.revoke.mutateAsync(i.id)}>
              {t('studio.membersSettings.revoke')}
            </TextButton>
          </div>
        ))}
      </div>
      {outside.length > 0 && (
        <div className="row g8 wrap">
          <Select
            compact
            searchable
            ariaLabel={t('studio.membersSettings.someoneAlreadyInKovar')}
            placeholder={t('studio.membersSettings.addSomeoneAlreadyIn')}
            value={adding}
            onChange={setAdding}
            options={outside.map((p) => ({ value: p.id, label: p.name, text: p.name }))}
          />
          <Select
            compact
            ariaLabel={t('studio.membersSettings.theirRole')}
            value={role}
            onChange={setRole}
            options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
          />
          <Button
            size="sm"
            variant="primary"
            busy={write.busy}
            disabled={!adding}
            onClick={() => {
              const id = adding
              if (!id) return
              void write
                .run(async () => {
                  await api.setMember(ws, id, role, [])
                  return true
                })
                .then((ok) => {
                  if (ok) setAdding(undefined)
                  return ok
                })
            }}
          >
            {t('studio.membersSettings.addToTheStudio')}
          </Button>
        </div>
      )}
    </section>
  )
}
