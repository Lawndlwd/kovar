import { useState } from 'react'

import { Button } from '../components/Button'
import { useToast } from '../components/Dialog'
import { Field } from '../components/Field'
import { Modal } from '../components/Modal'
import { TextInput } from '../components/TextInput'
import { errorMessage } from '../helpers/format'
import { ROLE_LABEL } from '../helpers/studio'
import { useInvites } from '../hooks/useInvites'
import { t, language } from '../i18n/t'
import type { InviteResult } from '../types/mail'
import type { StudioData, StudioRole } from '../types/studio'

/** The role cards, as the design words them. */
const ROLE_CARDS: Array<{ role: StudioRole; desc: string }> = [
  { role: 'producer', desc: t('studio.studioInvite.makesPiecesPostsPlans') },
  { role: 'reviewer', desc: t('studio.studioInvite.approvesOrSendsBack') },
  { role: 'viewer', desc: t('studio.studioInvite.seesComments') },
  { role: 'owner', desc: t('studio.studioInvite.runsTheStudioAnd') },
]

/**
 * Invite someone into this studio, as the design's modal: pick their role (cards that say what each
 * does) and what they see (every channel, or some), optionally an address to email it and a name to
 * greet them; then the one-use link to copy.
 */
export function StudioInvite({ ws, studio, onClose }: { ws: string; studio: StudioData; onClose: () => void }) {
  const { create } = useInvites(false)
  const toast = useToast()
  const [role, setRole] = useState<StudioRole>('reviewer')
  const [channels, setChannels] = useState<string[]>([])
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [made, setMade] = useState<InviteResult | null>(null)
  const owner = role === 'owner'

  const invite = async () => {
    try {
      const r = await create.mutateAsync({
        role: 'member',
        workspace: ws,
        studioRole: role,
        channels: owner ? [] : channels,
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(name.trim() ? { name: name.trim() } : {}),
      })
      setMade(r)
      if (r.sent) toast(t('studio.studioInvite.inviteEmailedToValue1', { email: r.email ?? '' }))
    } catch (err) {
      toast(errorMessage(err), 'bad')
    }
  }

  const copy = (link: string) => {
    void navigator.clipboard.writeText(link)
    toast(t('studio.studioInvite.linkCopied'))
  }

  return (
    <Modal
      kicker={t('studio.studioInvite.uppercaseMembers', { role: studio.studio.name.toLocaleUpperCase(language) })}
      title={t('studio.studioInvite.inviteSomeone')}
      onClose={onClose}
      actions={
        made ? (
          <Button variant="primary" onClick={onClose}>
            {t('common.done')}
          </Button>
        ) : (
          <Button variant="primary" busy={create.isPending} onClick={() => void invite()}>
            {email.trim() ? t('studio.studioInvite.sendInvite') : t('studio.studioInvite.createTheLink')}
          </Button>
        )
      }
    >
      <fieldset className="inv-set" disabled={!!made}>
        <legend className="dash-k">{t('common.role')}</legend>
        <div className="inv-roles">
          {ROLE_CARDS.map(({ role: r, desc }) => (
            <Button
              key={r}
              className={`inv-role${role === r ? ' on' : ''}`}
              aria-pressed={role === r}
              onClick={() => setRole(r)}
            >
              <span className={`inv-radio${role === r ? ' on' : ''}`} aria-hidden="true" />
              <span className="inv-role-t">
                <b>{ROLE_LABEL[r]}</b>
                <span>{desc}</span>
              </span>
            </Button>
          ))}
        </div>
      </fieldset>
      {!owner && studio.channels.length > 1 && (
        <fieldset className="inv-set" disabled={!!made}>
          <legend className="dash-k">{t('studio.studioInvite.sees')}</legend>
          <span className="inv-scopes">
            <Button
              className={`inv-scope${channels.length === 0 ? ' on' : ''}`}
              aria-pressed={channels.length === 0}
              onClick={() => setChannels([])}
            >
              {t('studio.studioInvite.everything')}
            </Button>
            {studio.channels.map((c) => {
              const on = channels.includes(c.id)
              return (
                <Button
                  key={c.id}
                  className={`inv-scope${on ? ' on' : ''}`}
                  aria-pressed={on}
                  dir="auto"
                  onClick={() => setChannels(on ? channels.filter((x) => x !== c.id) : [...channels, c.id])}
                >
                  {t('studio.studioInvite.nameChannel', { name: c.name })}
                </Button>
              )
            })}
          </span>
        </fieldset>
      )}
      {made ? (
        <>
          <div className="inv-link">
            <span className="dash-k">
              {made.sent
                ? t('studio.studioInvite.emailedToUppercase', { email: (made.email ?? '').toLocaleUpperCase(language) })
                : ''}
              {t('studio.studioInvite.inviteLinkOneUse')}
            </span>
            <span className="inv-link-row">
              <code className="inv-link-code">{made.link}</code>
              <Button size="sm" className="pv-btn" onClick={() => copy(made.link)}>
                {t('studio.studioInvite.copyLink')}
              </Button>
            </span>
          </div>
          {made.sendError && (
            <span className="help err">{t('studio.studioInvite.theEmailDidnT', { sendError: made.sendError })}</span>
          )}
          <span className="modal-note">{t('studio.studioInvite.sendTheLinkYourself')}</span>
        </>
      ) : (
        <div className="row g12 wrap fields">
          <Field
            label={t('studio.studioInvite.emailOptional')}
            className="grow"
            help={t('studio.studioInvite.emailedToThemWhen')}
          >
            <TextInput
              type="email"
              value={email}
              placeholder={t('studio.studioInvite.nameYourdomainCom')}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label={t('studio.studioInvite.nameOptional')} help={t('studio.studioInvite.greetsThemAndFills')}>
            <TextInput
              value={name}
              maxLength={60}
              placeholder={t('studio.studioInvite.dana')}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
        </div>
      )}
    </Modal>
  )
}
