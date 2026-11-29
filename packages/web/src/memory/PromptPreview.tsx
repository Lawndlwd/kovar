import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { api } from '../api'
import { t } from '../i18n/t'
import { IconChevDown, IconChevRight } from '../icons'

/** The exact block added to the AI's system prompt, for when you wonder what it knows. */
export function PromptPreview({ ws }: { ws: string }) {
  const [open, setOpen] = useState(false)
  const { data } = useQuery({
    queryKey: ['memory', 'prompt', ws],
    queryFn: () => api.memoryPrompt(ws),
    enabled: open,
  })
  return (
    <section className="props" aria-label={t('memory.promptPreview.whatTheAiSees')}>
      <div className="props-h">
        <button type="button" className="mono row g8" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? <IconChevDown /> : <IconChevRight />}
          {t('memory.promptPreview.whatTheAiSees2')}
          <span className="muted">{t('memory.promptPreview.addedToEveryPrompt', { ws })}</span>
        </button>
      </div>
      {open && (
        <pre
          className="mono-s"
          style={{
            margin: 0,
            padding: 'var(--sp-3) var(--sp-4)',
            whiteSpace: 'pre-wrap',
            maxHeight: 420,
            overflow: 'auto',
          }}
        >
          {data?.text ?? t('memory.promptPreview.loading')}
        </pre>
      )}
    </section>
  )
}
