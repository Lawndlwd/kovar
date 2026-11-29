import { t, language } from '../i18n/t'
import type { InboxItem } from '../types/studio'
import { MONTHS_SHORT, WEEKDAYS_SHORT } from './dates'

/** How an Inbox line says what it is, as the design writes it. */
export const INBOX_KIND: Record<InboxItem['kind'], string> = {
  approve: t('helpers.inboxView.kind.approve'),
  'new-version': t('helpers.inboxView.kind.newVersion'),
  post: t('helpers.inboxView.kind.post'),
  mention: t('helpers.inboxView.kind.mention'),
  'sent-back': t('helpers.inboxView.kind.sentBack'),
  comment: t('helpers.inboxView.kind.comment'),
  access: t('helpers.inboxView.kind.access'),
}

/** The dot before a line: your move (do), something went wrong (bad), or just to know (quiet). */
export function inboxTone(kind: InboxItem['kind']): 'do' | 'bad' | 'quiet' {
  if (kind === 'sent-back') return 'bad'
  if (kind === 'comment') return 'quiet'
  return 'do'
}

/** Whether a line's own text says it best (what someone said or asked), rather than the piece's title. */
export const saysText = (kind: InboxItem['kind']) =>
  kind === 'mention' || kind === 'comment' || kind === 'sent-back' || kind === 'access'

/** Needs you: what asks you to decide, post or answer; comments are only in All. */
export const needsYou = (i: InboxItem) => i.kind !== 'comment'

/** When, as short as the list has room for: "NOW", "12 MIN", "3 H", "THU", "24 NOV". */
export function shortWhen(at: number, now: Date): string {
  const mins = Math.round((now.getTime() - at) / 60_000)
  if (mins < 1) return t('helpers.inboxView.now')
  if (mins < 60) return t('helpers.inboxView.minutes', { minutes: mins })
  if (mins < 24 * 60) return t('helpers.inboxView.hours', { hours: Math.floor(mins / 60) })
  const d = new Date(at)
  if (mins < 7 * 24 * 60) return (WEEKDAYS_SHORT[d.getDay()] ?? '').toLocaleUpperCase(language)
  return `${d.getDate()} ${(MONTHS_SHORT[d.getMonth()] ?? '').toLocaleUpperCase(language)}`
}

/** The badge on a phone's Today card: what to do, dark when it is a decision ("APPROVE", "POST 18:00"). */
export function todayBadge(i: InboxItem, postAt: string | null): { label: string; dark: boolean } {
  if (i.kind === 'approve') return { label: t('common.approve'), dark: true }
  if (i.kind === 'new-version') return { label: t('common.review'), dark: true }
  if (i.kind === 'post')
    return {
      label: postAt?.includes('T')
        ? t('helpers.inboxView.postAt', { time: postAt.slice(11, 16) })
        : t('helpers.inboxView.post'),
      dark: false,
    }
  if (i.kind === 'access') return { label: t('helpers.inboxView.access'), dark: true }
  return { label: INBOX_KIND[i.kind].split(' ')[0] ?? '', dark: false }
}
