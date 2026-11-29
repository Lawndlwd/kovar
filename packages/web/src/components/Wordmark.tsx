import { t } from '../i18n/t'

/**
 * Kovar's logo: the talk hammer (a hammer whose head is a speech bubble, striking sparks — a team
 * that talks and makes) and KOVAR. Follows the theme: the bubble is the accent, the last dot and the
 * sparks are ember. `word: false` shows the mark alone; `wordClass` styles the word (e.g. hide-narrow).
 */
export function Wordmark({ word = true, wordClass, size = 22 }: { word?: boolean; wordClass?: string; size?: number }) {
  return (
    <div className="wordmark">
      <svg width={size} height={size} viewBox="4 16 176 176" aria-hidden="true" className="wordmark-mark">
        <path d="M116 104 L150 172" fill="none" stroke="var(--ink-2)" strokeWidth="16" strokeLinecap="round" />
        <path
          d="M70 40 L150 40 Q172 40 172 62 L172 82 Q172 104 150 104 L104 104 L88 120 L90 104 L70 104 Q48 104 48 82 L48 62 Q48 40 70 40 Z"
          fill="var(--accent)"
        />
        <circle cx="86" cy="72" r="8" fill="var(--bg)" />
        <circle cx="110" cy="72" r="8" fill="var(--bg)" />
        <circle cx="134" cy="72" r="8" fill="var(--ember)" />
        <path
          d="M36 44 L20 34 M32 72 L12 72 M36 100 L20 110"
          fill="none"
          stroke="var(--ember)"
          strokeWidth="7"
          strokeLinecap="round"
        />
      </svg>
      {word && <span className={wordClass}>{t('components.wordmark.kovar')}</span>}
    </div>
  )
}
