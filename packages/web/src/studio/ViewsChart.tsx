import { monthDay } from '../helpers/dates'
import { formatNumber } from '../helpers/format'
import { t } from '../i18n/t'

/**
 * A channel's views at 24 h by day: one bar per day (hover for the day and its views), the total
 * on the right, the first and last day under it.
 */
export function ViewsChart({ title, days, values }: { title: string; days: string[]; values: number[] }) {
  const max = Math.max(...values, 1)
  const total = values.reduce((a, b) => a + b, 0)
  return (
    <figure className="dash-card dash-chart">
      <figcaption className="dash-chart-cap">
        <span className="dash-card-t" dir="auto">
          {title}
        </span>
        <span className="dash-mono">{t('studio.viewsChart.localestringViews', { views: formatNumber(total) })}</span>
      </figcaption>
      <div
        className="dash-bars"
        role="img"
        aria-label={t('studio.viewsChart.titleLocalestringViewsOver', {
          title,
          views: formatNumber(total),
          days: days.length,
        })}
      >
        {values.map((v, i) => (
          <span
            key={days[i]}
            className="dash-bar"
            title={t('studio.viewsChart.monthdayLocalestringViews', {
              day: monthDay(days[i] ?? ''),
              views: formatNumber(v),
            })}
            style={{ height: `${Math.max(2, Math.round((v / max) * 100))}%` }}
          />
        ))}
      </div>
      <span className="dash-axis">
        <span>{monthDay(days[0] ?? '')}</span>
        <span>{monthDay(days.at(-1) ?? '')}</span>
      </span>
    </figure>
  )
}
