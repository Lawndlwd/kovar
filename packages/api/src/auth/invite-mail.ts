// Emailing an invite: the words it's filled with, and sending it (or saying why it didn't go).
import type { Invite, InviteStore } from '@kovar/db'
import { errorMessage } from '@kovar/jobs'

import type { Mailer } from '../mail/mailer.js'

const ROLE_WORDS: Record<string, string> = {
  owner: 'an Owner',
  producer: 'a Producer',
  reviewer: 'a Reviewer',
  viewer: 'a Viewer',
}

/** The invite email's placeholders. */
function inviteVars(invite: Invite, inviter: string, link: string): Record<string, string> {
  return {
    name: invite.name || 'there',
    inviter,
    workspace: invite.workspace ?? '',
    role: invite.role === 'admin' ? 'an admin' : (ROLE_WORDS[invite.studioRole ?? ''] ?? 'a member'),
    note: invite.note ?? '',
    link,
    expires: new Date(invite.expiresAt).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
  }
}

/** What happened to the email: sent, not asked for (no address), or why it failed. */
export type Sent = { sent: boolean; sendError?: string }

/** Emails the invite when it has an address, and notes when it went. The invite stands either way. */
export async function sendInvite(
  mailer: Mailer,
  invites: InviteStore,
  invite: Invite,
  inviter: string,
  link: string,
): Promise<Sent> {
  if (!invite.email) return { sent: false }
  try {
    await mailer.send('invite', invite.email, inviteVars(invite, inviter, link))
    invites.markSent(invite.id)
    return { sent: true }
  } catch (err) {
    return { sent: false, sendError: errorMessage(err) }
  }
}
