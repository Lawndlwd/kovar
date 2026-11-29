import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { TextInput } from '../components/TextInput'
import { addDays, monthDay, ymd } from '../helpers/dates'
import { formatNumber } from '../helpers/format'
import { daysBetween } from '../helpers/studioPlan'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { displayLocale, t, language } from '../i18n/t'
import type { Sprint } from '../types/studio'

/**
 * Progress toward the sprint's target, one bar per day (typed by hand, until numbers are read
 * from the accounts), against the target line; and a box to type today's count.
 */
export function SprintProgress({
  ws,
  sprint,
  today,
  canType,
}: {
  ws: string
  sprint: Sprint
  today: string
  canType: boolean
}) {
  const write = useStudioWrite(ws)
  const [value, setValue] = useState('')
  const total = daysBetween(sprint.starts, sprint.ends)
  const start = new Date(`${sprint.starts}T00:00`)
  const days = Array.from({ length: total }, (_, i) => ymd(addDays(start, i)))
  const byDay = new Map(sprint.counts.map((c) => [c.day, c.value]))
  const top = Math.max(sprint.target ?? 0, ...sprint.counts.map((c) => c.value), 1)
  const label = sprint.targetLabel || 'count'
  const inSprint = today >= sprint.starts && today <= sprint.ends
  const n = Number(value)

  return (
    <figure className="dash-card dash-chart" aria-label={t('studio.sprintProgress.progress')}>
      <figcaption className="dash-chart-cap">
        <span className="dash-card-t">
          {sprint.target
            ? t('studio.sprintProgress.soFarGoal', {
                label: label.charAt(0).toLocaleUpperCase(language) + label.slice(1),
              })
            : t('studio.sprintProgress.soFar', { label: label.charAt(0).toLocaleUpperCase(language) + label.slice(1) })}
        </span>
        <span className="dash-mono">
          {t('studio.sprintProgress.youTypeTheUppercase', { label: label.toLocaleUpperCase(language) })}
          {sprint.counts.at(-1)
            ? t('studio.sprintProgress.lastMonthday', { monthDay: monthDay(sprint.counts.at(-1)?.day ?? '') })
            : ''}
        </span>
      </figcaption>
      <ol className="studio-bars" aria-label={t('studio.sprintProgress.labelByDay', { label })}>
        {days.map((d, i) => {
          const v = byDay.get(d)
          return (
            <li
              key={d}
              title={
                v === undefined
                  ? t('studio.sprintProgress.dayValue1NotYet', { day: i + 1 })
                  : t('studio.sprintProgress.dayValue1LocalestringLabel', {
                      day: i + 1,
                      value: v.toLocaleString(displayLocale),
                      label,
                    })
              }
            >
              <i
                className={v === undefined ? 'none' : ''}
                style={{ height: `${v === undefined ? 2 : Math.max(2, (v / top) * 100)}%` }}
              />
            </li>
          )
        })}
        {sprint.target && (
          // The straight line from nothing on the first day to the goal on the last.
          <svg className="sprint-goal" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1="0" y1="100" x2="100" y2={100 - (sprint.target / top) * 100} vectorEffect="non-scaling-stroke" />
          </svg>
        )}
      </ol>
      <span className="dash-axis">
        <span>{monthDay(sprint.starts)}</span>
        {sprint.target && (
          <span>{t('studio.sprintProgress.goalLineLocalestring', { target: formatNumber(sprint.target) })}</span>
        )}
        <span>{monthDay(sprint.ends)}</span>
      </span>
      {canType && inSprint && (
        <form
          className="row g8"
          onSubmit={(e) => {
            e.preventDefault()
            if (!value.trim() || !Number.isInteger(n) || n < 0) return
            void write
              .run(() => api.setSprintCount(ws, sprint.id, today, n))
              .then((ok) => {
                if (ok) setValue('')
                return ok
              })
          }}
        >
          <TextInput
            compact
            inputMode="numeric"
            aria-label={t('studio.sprintProgress.todaySLabel', { label })}
            placeholder={t('studio.sprintProgress.todaySLabel', { label })}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            style={{ maxWidth: 200 }}
          />
          <Button size="sm" type="submit" busy={write.busy} disabled={!value.trim() || !Number.isInteger(n) || n < 0}>
            {t('common.save')}
          </Button>
        </form>
      )}
    </figure>
  )
}
