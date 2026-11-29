import { Link } from 'react-router'

import { ymd } from '../helpers/dates'
import { channelShort } from '../helpers/studio'
import { currentSprint, postedBetween, sprintClock } from '../helpers/studioPlan'
import { wsUrl } from '../helpers/urls'
import { useNow } from '../hooks/useNow'
import { useSprints } from '../hooks/useSprints'
import { t, language } from '../i18n/t'
import type { PieceSummary, StudioData } from '../types/studio'

/**
 * The running sprint beside the Pieces title: its goal, which day of how many, and each channel's
 * posts today against its daily target. Opens the sprint. Nothing when no sprint is running.
 */
export function SprintPill({ ws, studio, pieces }: { ws: string; studio: StudioData; pieces: PieceSummary[] }) {
  const sprints = useSprints(ws).data ?? []
  const today = ymd(useNow(60_000))
  const sprint = currentSprint(sprints, today)
  if (!sprint) return null
  const clock = sprintClock(sprint, today)
  if (clock.phase !== 'now') return null
  const goal = (sprint.targetLabel || sprint.name).toLocaleUpperCase(language)
  return (
    <Link to={wsUrl(ws, 'studio/sprints')} className="sprint-pill">
      <span className="col g2">
        <span className="sprint-pill-k">{t('studio.sprintPill.sprintGoal', { goal })}</span>
        <span className="sprint-pill-t">
          {t('studio.sprintPill.dayOf', { day: clock.day, total: clock.total, count: clock.left })}
        </span>
      </span>
      <span className="sprint-pill-today">
        {studio.channels
          .filter((c) => c.perDayMax ?? c.perDayMin)
          .map((c) => (
            <span key={c.id}>
              {channelShort(c)}{' '}
              {postedBetween(
                pieces.filter((p) => p.channelId === c.id),
                today,
                today,
              )}
              /{c.perDayMax ?? c.perDayMin}
              {t('studio.sprintPill.today')}
            </span>
          ))}
      </span>
    </Link>
  )
}
