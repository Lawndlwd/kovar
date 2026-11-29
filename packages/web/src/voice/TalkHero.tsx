import { IconButton } from '../components/IconButton'
import { t } from '../i18n/t'
import { IconStudioMic } from '../icons'
import { HERO_BARS, HERO_EXAMPLES, heroHeadline, heroHint } from './helpers'
import { useVoice } from './VoiceProvider'

/**
 * The dashboard's giant way in: a studio mic in a ring of sound bars that move with the call
 * (breathing while it listens, racing while it speaks), and the words to start with. During a call
 * the headline becomes what each side is saying.
 */
export function TalkHero() {
  const call = useVoice()
  const { status, said, heard } = call.view
  const live = call.active
  const line = live ? said || heard : ''
  return (
    <section className={`talk-hero is-${status}`} aria-label={t('voice.talkHero.talkToKovar')}>
      <div className="talk-copy">
        <span className="mono-s talk-kicker">{t('voice.talkHero.kovarLiveVoice')}</span>
        {line ? (
          <p className="talk-live" dir="auto" aria-live="polite">
            {line}
          </p>
        ) : (
          <h2 className="talk-title">
            {heroHeadline(status).map((l) => (
              <span key={l}>{l}</span>
            ))}
          </h2>
        )}
        {!live && (
          <>
            <p className="talk-sub">{t('voice.talkHero.askWhatSWaiting')}</p>
            <ul className="talk-examples" aria-label={t('voice.talkHero.thingsToSay')}>
              {HERO_EXAMPLES.map((x) => (
                <li key={x} className="mono-s">
                  “{x}”
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="talk-stage">
        <div className="talk-ring" aria-hidden="true">
          {Array.from({ length: HERO_BARS }, (_, i) => (
            // Each bar's angle and phase come from its place in the ring.
            <i key={i} style={{ transform: `rotate(${(360 / HERO_BARS) * i}deg)` }}>
              <b style={{ animationDelay: `${-((i * 7) % HERO_BARS) * 37}ms` }} />
            </i>
          ))}
        </div>
        <span className="talk-pulse" aria-hidden="true" />
        <span className="talk-pulse two" aria-hidden="true" />
        <IconButton
          label={live ? t('voice.talkHero.hangUp') : t('voice.talkHero.talkToKovar2')}
          aria-pressed={live}
          className="talk-mic"
          onClick={call.toggle}
        >
          <IconStudioMic />
        </IconButton>
        <span className="mono-s talk-hint">
          {heroHint(status)}
          {!live && <span className="hide-narrow"> · ⌘⇧.</span>}
        </span>
      </div>
    </section>
  )
}
