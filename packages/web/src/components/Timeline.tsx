import { timecode } from '../helpers/format'
import { fractionAt, keySeek } from '../helpers/video'
import { t } from '../i18n/t'

/**
 * A video's timeline in Kovar's look: what has played, a mark per comment (click one to jump there),
 * and the playhead, the talk hammer's bubble. Press and drag anywhere on it to scrub; ← → step a
 * second (Shift: five), Home and End go to the ends.
 */
export function Timeline({
  duration,
  time,
  marks,
  label,
  onSeek,
}: {
  duration: number
  time: number
  marks: Array<{ id: string; at: number; title: string }>
  label: string
  onSeek: (at: number) => void
}) {
  const pct = duration ? `${(Math.min(time, duration) / duration) * 100}%` : '0%'
  const seekTo = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    onSeek(fractionAt(e.clientX, r.left, r.width) * duration)
  }
  return (
    <div className="kv-tl">
      <div
        className="kv-tl-track"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(time)}
        aria-valuetext={t('components.timeline.timeOfDuration', {
          time: timecode(time),
          duration: timecode(duration),
        })}
        onPointerDown={(e) => {
          if (!duration || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          seekTo(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) seekTo(e)
        }}
        onKeyDown={(e) => {
          const to = duration ? keySeek(e.key, e.shiftKey, time, duration) : null
          if (to === null) return
          e.preventDefault()
          onSeek(to)
        }}
      >
        <span className="kv-tl-rail">
          <span className="kv-tl-played" style={{ width: pct }} />
        </span>
        <span className="kv-tl-head" style={{ left: pct }} aria-hidden="true">
          <svg width="18" height="14" viewBox="44 36 132 88">
            <path
              d="M70 40 L150 40 Q172 40 172 62 L172 82 Q172 104 150 104 L104 104 L88 120 L90 104 L70 104 Q48 104 48 82 L48 62 Q48 40 70 40 Z"
              fill="var(--accent-soft)"
            />
            <circle cx="134" cy="72" r="11" fill="var(--ember)" />
          </svg>
        </span>
      </div>
      {duration > 0 &&
        marks.map((m) => (
          <button
            key={m.id}
            type="button"
            className="kv-tl-mark"
            style={{ left: `${(Math.min(m.at, duration) / duration) * 100}%` }}
            title={m.title}
            aria-label={m.title}
            onClick={() => onSeek(m.at)}
          />
        ))}
    </div>
  )
}
