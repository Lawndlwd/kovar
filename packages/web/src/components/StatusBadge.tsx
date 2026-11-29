import type { ReactNode } from 'react'

import { t } from '../i18n/t'
import { IconCheck, IconClock, IconCross, IconSkip, IconSpin, IconTimeout } from '../icons'

export type RunState = 'ok' | 'failed' | 'timeout' | 'skipped' | 'running' | 'scheduled'

const ST: Record<RunState, { cls: string; word: string; icon: ReactNode }> = {
  ok: { cls: 'st-ok', word: t('components.statusBadge.ok'), icon: <IconCheck /> },
  failed: { cls: 'st-fail', word: t('components.statusBadge.failed'), icon: <IconCross /> },
  timeout: { cls: 'st-time', word: t('components.statusBadge.timedOut'), icon: <IconTimeout /> },
  skipped: { cls: 'st-skip', word: t('components.statusBadge.skipped'), icon: <IconSkip /> },
  running: { cls: 'st-run', word: t('common.running'), icon: <IconSpin size={11} sw={2.2} /> },
  scheduled: { cls: 'st-sched', word: t('components.statusBadge.scheduled'), icon: <IconClock size={11} sw={1.8} /> },
}

/** Run / AI state badge — always glyph + word, never colour alone. */
export function StatusBadge({ state, children }: { state: RunState; children?: ReactNode }) {
  const s = ST[state]
  return (
    <span className={`st ${s.cls}`}>
      {s.icon}
      {children ?? s.word}
    </span>
  )
}
