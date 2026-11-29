import { addDays, dayLabel, ymd } from '../helpers/dates'
import { dayGoal, perDay } from '../helpers/studioPlan'
import { postsPerDay } from '../helpers/studioStats'
import { t } from '../i18n/t'
import type { Channel, PostStats } from '../types/studio'

const DAYS = 14

/** A channel's last two weeks: posts that went live each day, against its daily goal. */
export function ChannelPace({ channel, stats, today }: { channel: Channel; stats: PostStats[]; today: Date }) {
  const days = Array.from({ length: DAYS }, (_, i) => ymd(addDays(today, i - DAYS + 1)))
  const mine = stats.filter((p) => p.piece.channelId === channel.id)
  const counts = postsPerDay(mine, days)
  const goal = perDay(channel)
  const top = Math.max(goal, ...counts, 1)
  const week = counts.slice(-7).reduce((a, b) => a + b, 0)
  return (
    <section
      className="studio-box col g10"
      aria-label={t('studio.channelPace.namePostsPerDay', { name: channel.name })}
    >
      <span className="row between g8">
        <b dir="auto">{channel.name}</b>
        <span className="mono-s muted">{dayGoal(channel) || t('studio.channelPace.noDailyGoal')}</span>
      </span>
      <span className="row g8" style={{ alignItems: 'baseline' }}>
        <b className="studio-kpi-n">{week}</b>
        <span className="mono-s muted">
          {goal
            ? t('studio.channelPace.postedThisWeekGoal', { goal: goal * 7 })
            : t('studio.channelPace.postedThisWeek')}
        </span>
      </span>
      <ol className="studio-bars small-bars" aria-label={t('studio.channelPace.postsPerDayLast')}>
        {counts.map((c, i) => (
          <li
            key={days[i]}
            title={t('studio.channelPace.daylabelCPosted', { dayLabel: dayLabel(new Date(`${days[i]}T12:00`)), c })}
          >
            <i className={c === 0 ? 'none' : ''} style={{ height: `${c === 0 ? 2 : (c / top) * 100}%` }} />
          </li>
        ))}
        {goal > 0 && (
          <span className="studio-goal-line" style={{ bottom: `${(goal / top) * 100}%` }} aria-hidden="true" />
        )}
      </ol>
    </section>
  )
}
