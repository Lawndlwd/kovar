import { push } from '@kovar/jobs'

// Security events pushed to your phone or chat (ntfy and/or a webhook, see NTFY_* and
// NOTIFY_WEBHOOK_URL), so a sign-in you didn't make is noticed right away. Never blocks or fails the
// request; with nothing set up it only logs.

export type Alert = (title: string, message: string) => void

export const pushAlert: Alert = (title, message) => {
  console.warn(`[auth] ${title}: ${message}`)
  void push({ title: `kovar · ${title}`, body: message, tags: 'lock', priority: 'high' })
}
