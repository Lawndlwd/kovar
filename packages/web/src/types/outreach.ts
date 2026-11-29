// A studio's emails to people outside it (Settings › Contacts and Emails), as the API sends them.

/** Someone outside the studio it emails: a guest, a sponsor, a client. */
export type Contact = {
  id: string
  email: string
  name: string
  company: string
  tags: string[]
  note: string
  /** When they unsubscribed (their email's link): the studio never emails them again. */
  unsubscribedAt: number | null
  createdAt: number
}

export type ContactInput = { email: string; name?: string; company?: string; tags?: string[]; note?: string }

/** An email the studio writes once and sends to its contacts, with {{placeholders}}. */
export type EmailTemplate = { id: string; name: string; subject: string; body: string; updatedAt: number }

export type EmailTemplateInput = { name: string; subject: string; body: string }

export type EmailSendStatus = 'queued' | 'sent' | 'failed' | 'skipped'

/** One email to one contact, in the send history. */
export type EmailSend = {
  id: string
  batchId: string
  templateName: string
  contactId: string | null
  email: string
  subject: string
  status: EmailSendStatus
  error: string | null
  sentBy: string
  createdAt: number
  sentAt: number | null
}

/** Whether the studio can send now, how many more today, and what it sent. */
export type EmailsState = { configured: boolean; dailyLimit: number; left: number; sends: EmailSend[] }

export type EmailDraftRequest = { brief: string; language?: string; subject?: string; body?: string }
