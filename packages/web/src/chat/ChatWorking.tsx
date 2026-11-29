import { useAuiState } from '@assistant-ui/react'

import { AiWorking } from '../components/AiWorking'
import { t } from '../i18n/t'

const STEPS = [t('chat.chatWorking.step1'), t('chat.chatWorking.step2'), t('chat.chatWorking.step3')]

/** Under the conversation while the AI answers: what it is doing, and the tool it is using now. */
export function ChatWorking() {
  const tool = useAuiState((s) => {
    const last = s.thread.messages.at(-1)
    if (last?.role !== 'assistant') return undefined
    const running = last.content.findLast((c) => c.type === 'tool-call' && c.result === undefined)
    return running?.type === 'tool-call' ? running.toolName : undefined
  })
  return (
    <div className="chat-working">
      <AiWorking steps={STEPS} detail={tool ? t('chat.chatWorking.using', { tool }) : undefined} />
    </div>
  )
}
