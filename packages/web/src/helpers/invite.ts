import { t } from '../i18n/t'
import type { InviteInfo } from '../types/mail'

const STUDIO_LINE = {
  owner: t('helpers.invite.studioRole.owner'),
  producer: t('helpers.invite.studioRole.producer'),
  reviewer: t('helpers.invite.studioRole.reviewer'),
  viewer: t('helpers.invite.studioRole.viewer'),
}

/** "Reviewer: you approve or send back": the role an invite gives, as the join page says it. */
export function inviteRole(info: Pick<InviteInfo, 'role' | 'studioRole'>): string {
  if (info.studioRole) return STUDIO_LINE[info.studioRole]
  return info.role === 'admin' ? t('helpers.invite.admin') : t('helpers.invite.member')
}

/** "Join Production": where the invite leads (the studio, else the organization). */
export const inviteTitle = (info: Pick<InviteInfo, 'studio' | 'org'> | undefined) =>
  t('helpers.invite.join', { name: info?.studio ?? info?.org ?? t('helpers.invite.theTeam') })

/** "The Arabic channel only", "The English and Arabic channels only", or every channel. */
export function inviteSees(sees: string[]): string {
  if (sees.length === 0) return t('helpers.invite.everyChannel')
  const names =
    sees.length === 1
      ? (sees[0] ?? '')
      : t('helpers.invite.namesAnd', { names: sees.slice(0, -1).join(', '), last: sees.at(-1) ?? '' })
  return t('helpers.invite.channelsOnly', { count: sees.length, names })
}
