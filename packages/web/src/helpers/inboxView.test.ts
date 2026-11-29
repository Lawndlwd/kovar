import { describe, expect, it } from 'vitest'

import type { InboxItem } from '../types/studio'
import { inboxTone, needsYou, saysText, shortWhen, todayBadge } from './inboxView'

const item = (kind: InboxItem['kind']): InboxItem => ({
  id: kind,
  kind,
  pieceId: null,
  key: null,
  title: '',
  text: '',
  at: 0,
  notificationId: null,
})

describe('inbox', () => {
  it('keeps comments out of Needs you, and marks what went wrong', () => {
    expect(needsYou(item('approve'))).toBe(true)
    expect(needsYou(item('comment'))).toBe(false)
    expect(inboxTone('sent-back')).toBe('bad')
    expect(inboxTone('post')).toBe('do')
  })

  it('says when in a few letters', () => {
    const now = new Date(2026, 10, 28, 12, 0)
    expect(shortWhen(now.getTime() - 12 * 60_000, now)).toBe('12 MIN')
    expect(shortWhen(now.getTime() - 3 * 3_600_000, now)).toBe('3 H')
    expect(shortWhen(new Date(2026, 10, 26, 9).getTime(), now)).toBe('THU')
    expect(shortWhen(new Date(2026, 9, 1).getTime(), now)).toBe('1 OCT')
  })
})

describe('saysText', () => {
  it('shows what was said or asked, not the title', () => {
    expect(saysText('access')).toBe(true)
    expect(saysText('mention')).toBe(true)
    expect(saysText('approve')).toBe(false)
  })
})

describe('todayBadge', () => {
  it('makes decisions dark', () => {
    expect(todayBadge(item('approve'), null)).toEqual({ label: 'APPROVE', dark: true })
    expect(todayBadge(item('new-version'), null)).toEqual({ label: 'REVIEW', dark: true })
  })
  it('gives a post its time', () => {
    expect(todayBadge(item('post'), '2026-11-29T18:00')).toEqual({ label: 'POST 18:00', dark: false })
    expect(todayBadge(item('post'), '2026-11-29')).toEqual({ label: 'POST', dark: false })
  })
  it('names what was said in one word', () => expect(todayBadge(item('mention'), null).label).toBe('MENTIONED'))
})
