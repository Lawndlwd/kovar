import { useState } from 'react'

import { useNow } from '../hooks/useNow'

/** How long each step's line shows before the next. */
const STEP_MS = 2800

/**
 * The AI at work: Kovar's sparks beside a typing bubble, a line saying what it is about (the `steps`
 * take turns, the last one stays), what it is using right now, and how long it has taken.
 */
export function AiWorking({ steps, detail }: { steps: string[]; detail?: string | undefined }) {
  const [start] = useState(() => Date.now())
  const now = useNow(1000).getTime()
  const elapsed = Math.max(0, now - start)
  const step = Math.min(Math.floor(elapsed / STEP_MS), steps.length - 1)
  return (
    <div className="ai-working" role="status" aria-live="polite">
      <span className="ai-working-mark" aria-hidden="true">
        <span className="ai-sparks">
          <i />
          <i />
          <i />
        </span>
        <span className="ai-bubble">
          <i />
          <i />
          <i />
        </span>
      </span>
      <span className="ai-working-t">
        <span key={step} className="ai-working-step">
          {steps[step]}
        </span>
        <span className="ai-working-meta">
          {detail ? `${detail} · ` : ''}
          {Math.floor(elapsed / 1000)} s
        </span>
      </span>
    </div>
  )
}
