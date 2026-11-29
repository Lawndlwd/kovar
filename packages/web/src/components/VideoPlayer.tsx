import { useRef, useState } from 'react'

import { timecode } from '../helpers/format'
import { nextRate, rateLabel } from '../helpers/video'
import { t } from '../i18n/t'
import { IconExpand, IconMuted, IconPause, IconPlay, IconVolume } from '../icons'
import { IconButton } from './IconButton'
import { Timeline } from './Timeline'

/** The talk hammer's head (a speech bubble), drawn as the big play button with its three sparks. */
const BUBBLE =
  'M70 40 L150 40 Q172 40 172 62 L172 82 Q172 104 150 104 L104 104 L88 120 L90 104 L70 104 Q48 104 48 82 L48 62 Q48 40 70 40 Z'

/**
 * Every video kovar plays, in its own player instead of the browser's: the hammer's bubble to play, a timeline to
 * scrub with a mark per comment, then play/pause, the time, the speed, sound and full screen.
 * Seeking pauses on that frame, so a comment can be pinned to it.
 */
const NO_MARKS: Array<{ id: string; at: number; title: string }> = []

export function VideoPlayer({
  src,
  name,
  marks = NO_MARKS,
  className = '',
  onMeta,
  onPaused,
}: {
  src: string
  name: string
  /** Points on the timeline to jump to (comments). */
  marks?: Array<{ id: string; at: number; title: string }>
  /** Sizes it where it's used (it fills its box otherwise). */
  className?: string
  onMeta?: (width: number, height: number, seconds: number) => void
  /** Where it was paused (null while it plays, or at the very start). */
  onPaused?: (at: number | null) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [duration, setDuration] = useState(0)
  const [time, setTime] = useState(0)
  const [paused, setPaused] = useState(true)
  const [muted, setMuted] = useState(false)
  const [rate, setRate] = useState(1)

  const play = () => void video.current?.play()
  const pause = () => video.current?.pause()
  const seek = (at: number) => {
    const v = video.current
    if (!v) return
    v.currentTime = at
    setTime(at)
    v.pause()
  }
  const fullScreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void box.current?.requestFullscreen()
  }

  return (
    <div ref={box} className={`kv-player ${className}`}>
      <div className="kv-screen">
        {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- studio footage has no caption track */}
        <video
          ref={video}
          className="kv-video"
          src={src}
          preload="metadata"
          playsInline
          muted={muted}
          aria-label={name}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget
            setDuration(v.duration || 0)
            onMeta?.(v.videoWidth, v.videoHeight, v.duration || 0)
          }}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onPlay={() => {
            setPaused(false)
            onPaused?.(null)
          }}
          onPause={(e) => {
            setPaused(true)
            onPaused?.(e.currentTarget.currentTime > 0 ? e.currentTarget.currentTime : null)
          }}
          onSeeked={(e) => {
            if (e.currentTarget.paused) onPaused?.(e.currentTarget.currentTime > 0 ? e.currentTarget.currentTime : null)
          }}
          onRateChange={(e) => setRate(e.currentTarget.playbackRate)}
        />
        {paused ? (
          <button type="button" className="kv-big" aria-label={t('components.videoPlayer.play')} onClick={play}>
            <svg width="98" height="55" viewBox="4 28 172 96" aria-hidden="true">
              <path d={BUBBLE} fill="var(--kv-lime)" />
              <path
                d="M36 44 L20 34 M32 72 L12 72 M36 100 L20 110"
                fill="none"
                stroke="var(--ember)"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <path d="M98 56 L98 88 L126 72 Z" fill="var(--kv-ink)" />
            </svg>
          </button>
        ) : (
          <button type="button" className="kv-hit" aria-label={t('components.videoPlayer.pause')} onClick={pause} />
        )}
      </div>
      <Timeline
        label={t('components.videoPlayer.timeline')}
        duration={duration}
        time={time}
        marks={marks}
        onSeek={seek}
      />
      <div className="kv-bar">
        <IconButton
          small
          className="kv-btn kv-play"
          label={paused ? t('components.videoPlayer.play') : t('components.videoPlayer.pause')}
          onClick={paused ? play : pause}
        >
          {paused ? <IconPlay size={13} /> : <IconPause size={13} />}
        </IconButton>
        <span className="kv-time">
          {timecode(time)}
          <span> / {timecode(duration)}</span>
        </span>
        <span className="grow" />
        <IconButton
          small
          className="kv-btn kv-rate"
          label={t('components.videoPlayer.speedRatelabel', { rateLabel: rateLabel(rate) })}
          onClick={() => {
            const v = video.current
            if (v) v.playbackRate = nextRate(rate)
          }}
        >
          {rateLabel(rate)}
        </IconButton>
        <IconButton
          small
          className="kv-btn"
          label={muted ? t('components.videoPlayer.soundOn') : t('components.videoPlayer.mute')}
          aria-pressed={muted}
          onClick={() => setMuted(!muted)}
        >
          {muted ? <IconMuted /> : <IconVolume />}
        </IconButton>
        <IconButton small className="kv-btn" label={t('components.videoPlayer.fullScreen')} onClick={fullScreen}>
          <IconExpand size={13} />
        </IconButton>
      </div>
    </div>
  )
}
