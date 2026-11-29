import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'

import { api } from '../api'
import { Button } from '../components/Button'
import { useToast } from '../components/Dialog'
import { Field } from '../components/Field'
import { Select } from '../components/Select'
import { TextArea } from '../components/TextArea'
import { TextInput } from '../components/TextInput'
import { errorMessage } from '../helpers/format'
import { ROLE_LABEL } from '../helpers/studio'
import { useInvites } from '../hooks/useInvites'
import { t } from '../i18n/t'
import type { InviteResult } from '../types/mail'
import type { StudioRole } from '../types/studio'
import { InviteLink } from './InviteLink'

const STUDIO_ROLES: StudioRole[] = ['producer', 'reviewer', 'viewer', 'owner']

/**
 * Inviting someone (owners): a member joins one studio with a role there; an admin owns every studio.
 * With an email address the invite is emailed (Settings › Mail); the link is shown either way.
 */
export function InviteForm({ canEmail }: { canEmail: boolean }) {
  const { create } = useInvites(false)
  const toast = useToast()
  const [role, setRole] = useState<'admin' | 'member'>('member')
  // The workspace you're in, unless you pick another.
  const { ws: here } = useParams()
  const workspaces = useQuery({ queryKey: ['workspaces'], queryFn: api.workspaces }).data ?? []
  const [picked, setPicked] = useState<string | null>(null)
  const workspace = picked ?? here ?? workspaces[0]?.name ?? ''
  const [studioRole, setStudioRole] = useState<StudioRole>('producer')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [made, setMade] = useState<InviteResult | null>(null)

  const invite = async () => {
    try {
      const r = await create.mutateAsync({
        role,
        ...(role === 'member' ? { workspace, studioRole } : {}),
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(name.trim() ? { name: name.trim() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      })
      setMade(r)
      if (r.sent) toast(t('settings.inviteForm.inviteEmailedToValue1', { email: r.email ?? '' }))
    } catch (err) {
      toast(errorMessage(err), 'bad')
    }
  }

  if (made)
    return (
      <InviteLink
        result={made}
        onDone={() => {
          setMade(null)
          setEmail('')
          setName('')
          setNote('')
        }}
      />
    )

  return (
    <div className="col g12">
      <div className="row g8 wrap">
        <Select
          compact
          value={role}
          options={[
            { value: 'member' as const, label: t('common.member') },
            { value: 'admin' as const, label: t('settings.inviteForm.admin') },
          ]}
          onChange={setRole}
          ariaLabel={t('settings.inviteForm.inviteRole')}
        />
        {role === 'member' && (
          <>
            <span className="small muted">{t('settings.inviteForm.to')}</span>
            <Select
              compact
              value={workspace}
              options={workspaces.map((w) => ({ value: w.name, label: w.name }))}
              onChange={setPicked}
              ariaLabel={t('settings.inviteForm.workspaceTheyJoin')}
            />
            <span className="small muted">{t('settings.inviteForm.as')}</span>
            <Select
              compact
              value={studioRole}
              options={STUDIO_ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
              onChange={setStudioRole}
              ariaLabel={t('settings.inviteForm.theirRoleInThe')}
            />
          </>
        )}
      </div>
      <div className="row g12 wrap fields">
        <Field
          label={t('settings.inviteForm.email')}
          className="grow"
          help={canEmail ? t('settings.inviteForm.theInviteIsEmailed') : t('settings.inviteForm.setUpSettingsMail')}
        >
          <TextInput
            type="email"
            value={email}
            placeholder={t('settings.inviteForm.doguYourdomainCom')}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label={t('common.name')} help={t('settings.inviteForm.greetsThemAndFills')}>
          <TextInput
            value={name}
            maxLength={60}
            placeholder={t('settings.inviteForm.dogu')}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
      </div>
      {email.trim() && (
        <Field label={t('settings.inviteForm.aNoteInThe')}>
          <TextArea rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      )}
      <div className="row g8">
        <Button
          size="sm"
          variant="primary"
          busy={create.isPending}
          disabled={role === 'member' && !workspace}
          onClick={() => void invite()}
        >
          {email.trim() && canEmail ? t('settings.inviteForm.sendInvite') : t('settings.inviteForm.createInviteLink')}
        </Button>
      </div>
    </div>
  )
}
