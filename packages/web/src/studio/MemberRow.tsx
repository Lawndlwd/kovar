import { useRef, useState } from 'react'

import { Checkbox } from '../components/Checkbox'
import { IconButton } from '../components/IconButton'
import { MenuItem } from '../components/MenuItem'
import { Popover } from '../components/Popover'
import { Select } from '../components/Select'
import { initials } from '../helpers/format'
import { passkeysLabel, seenLabel } from '../helpers/members'
import { ROLE_LABEL } from '../helpers/studio'
import { t } from '../i18n/t'
import { IconMore } from '../icons'
import type { Channel, KovarUser, Member, StudioRole } from '../types/studio'

const ROLES: StudioRole[] = ['owner', 'producer', 'reviewer', 'viewer']

/**
 * One person in the studio's members table: who they are, their role, what they see, their passkeys,
 * when they were last here, and ⋯ to limit them to some channels or remove them. kovar's owners and admins own every studio: fixed.
 */
export function MemberRow({
  member: m,
  user,
  channels,
  now,
  onSave,
  onRemove,
}: {
  member: Member
  now: Date
  user: KovarUser | undefined
  channels: Channel[]
  onSave: (patch: { role?: StudioRole; channels?: string[] }) => void
  onRemove: () => void
}) {
  const [open, setOpen] = useState(false)
  const more = useRef<HTMLButtonElement>(null)
  const builtIn = user?.role === 'owner' || user?.role === 'admin'
  const sees =
    builtIn || m.channels.length === 0
      ? t('studio.memberRow.everything')
      : m.channels.map((id) => channels.find((c) => c.id === id)?.name ?? '?').join(', ')
  return (
    <div className="mem-row">
      <span className="mem-person">
        <span className={`mem-av${m.role === 'owner' || builtIn ? ' dark' : ''}`} aria-hidden="true">
          {initials(m.name)}
        </span>
        <span className="col" style={{ minWidth: 0 }}>
          <b dir="auto">{m.name}</b>
          <span className="mem-mail">{user?.email ?? `@${m.handle}`}</span>
        </span>
      </span>
      {builtIn ? (
        <span className="mem-role mem-role-fixed">{t('studio.memberRow.kovarRole', { role: user.role })}</span>
      ) : (
        <Select
          compact
          className={`mem-role${m.role === 'owner' ? ' on' : ''}`}
          ariaLabel={t('studio.memberRow.nameSRole', { name: m.name })}
          value={m.role}
          onChange={(r) => onSave({ role: r })}
          options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
        />
      )}
      <span className="mem-sees" dir="auto">
        {sees}
      </span>
      <span className="mem-keys">{user ? passkeysLabel(user.passkeys) : '—'}</span>
      <span className="mem-seen">{user ? seenLabel(user.lastSeen, now) : '—'}</span>
      {builtIn ? (
        <span />
      ) : (
        <>
          <IconButton
            small
            ref={more}
            label={t('studio.memberRow.moreForName', { name: m.name })}
            onClick={() => setOpen((o) => !o)}
          >
            <IconMore />
          </IconButton>
          <Popover anchor={more} open={open} onClose={() => setOpen(false)} align="end" className="menu pv-pop">
            {channels.length > 1 && (
              <div className="col g6">
                <span className="dash-k">{t('studio.memberRow.seesNoneTickedEvery')}</span>
                {channels.map((c) => (
                  <span key={c.id} className="row g8 small">
                    <Checkbox
                      label={c.name}
                      checked={m.channels.includes(c.id)}
                      onChange={(on) =>
                        onSave({ channels: on ? [...m.channels, c.id] : m.channels.filter((x) => x !== c.id) })
                      }
                    />
                    <span dir="auto">{c.name}</span>
                  </span>
                ))}
              </div>
            )}
            <MenuItem
              onClick={() => {
                setOpen(false)
                onRemove()
              }}
            >
              {t('studio.memberRow.removeFromTheStudio')}
            </MenuItem>
          </Popover>
        </>
      )}
    </div>
  )
}
