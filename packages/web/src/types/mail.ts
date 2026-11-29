import type { StudioRole } from './studio'

/** How kovar sends email; the password itself never comes back, only whether one is saved. */
export type SmtpView = {
  host: string
  port: number
  user: string
  fromAddress: string
  fromName: string
  hasPassword: boolean
}

/** What a template's {{placeholders}} stand for. */
type Placeholder = { key: string; means: string }

/** One email kovar sends: its words (yours when `custom`, else kovar's) and its placeholders. */
export type MailTemplateView = {
  kind: string
  label: string
  subject: string
  body: string
  custom: boolean
  placeholders: Placeholder[]
}

export type MailSettings = { configured: boolean; smtp: SmtpView | null; templates: MailTemplateView[] }

/** Saving the SMTP settings: leave `password` out to keep the saved one. */
export type SmtpInput = Omit<SmtpView, 'hasPassword'> & { password?: string }

export type MailPreview = { subject: string; text: string; html: string }

/** An invite waiting to be accepted. */
export type PendingInvite = {
  id: string
  email: string | null
  name: string | null
  role: 'admin' | 'member'
  workspace: string | null
  studioRole: StudioRole | null
  /** The studio channels they'll see; empty: every channel. */
  channels: string[]
  createdAt: number
  expiresAt: number
  sentAt: number | null
}

/** What an invite link says before it is accepted: who it is for, where it leads, who sent it. */
export type InviteInfo = Pick<PendingInvite, 'name' | 'workspace' | 'role' | 'studioRole'> & {
  org: string | null
  /** The studio's name, when the invite leads into one. */
  studio: string | null
  invitedBy: string | null
  note: string | null
  /** The names of the channels they'll see; empty: every channel. */
  sees: string[]
}

/** A new (or re-sent) invite: its link, and whether the email went. */
export type InviteResult = PendingInvite & { code: string; link: string; sent: boolean; sendError?: string }
