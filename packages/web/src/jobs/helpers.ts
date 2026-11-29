import { dayLabel, hhmm } from '../helpers/dates'
import { t } from '../i18n/t'
import type { JobRow } from '../types/jobs'

const DAYS = [
  t('jobs.helpers.days.sun'),
  t('jobs.helpers.days.mon'),
  t('jobs.helpers.days.tue'),
  t('jobs.helpers.days.wed'),
  t('jobs.helpers.days.thu'),
  t('jobs.helpers.days.fri'),
  t('jobs.helpers.days.sat'),
]

/** "Mondays 15:14", "Every day 08:00", "Once · Fri 02 Oct 09:00"; falls back to the cron text. */
export function describeSchedule(job: NonNullable<JobRow['job']>): string {
  if (job.at) {
    const d = new Date(job.at)
    return t('jobs.helpers.onceAt', { at: Number.isNaN(d.getTime()) ? job.at : `${dayLabel(d)} ${hhmm(d)}` })
  }
  const parts = job.schedule?.trim().split(/\s+/) ?? []
  if (parts.length !== 5) return job.schedule ?? '—'
  const [m = '', h = '', dom, mon, dow = ''] = parts
  const cron = t('jobs.helpers.cron', { schedule: job.schedule ?? '' })
  if (!/^\d+$/.test(m) || !/^\d+$/.test(h) || dom !== '*' || mon !== '*') return cron
  const time = `${h.padStart(2, '0')}:${m.padStart(2, '0')}`
  if (dow === '*') return t('jobs.helpers.everyDay', { time })
  if (dow === '1-5') return t('jobs.helpers.weekdays', { time })
  if (/^[0-6]$/.test(dow)) return t('jobs.helpers.onDays', { days: DAYS[Number(dow)] ?? '', time })
  return cron
}
