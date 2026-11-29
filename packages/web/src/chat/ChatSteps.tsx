import { ChainOfThoughtPrimitive, useAuiState } from '@assistant-ui/react'

import { Button } from '../components/Button'
import { toolsUsed } from '../helpers/chatSteps'
import { t } from '../i18n/t'
import { IconChevDown, IconSpin } from '../icons'
import { ChatTool } from './ChatTool'

/**
 * A run of the AI's steps, its thinking and the tools it used, as one line: how many and which tools,
 * opening to each step. Live while the AI is still on it.
 */
export function ChatSteps() {
  const parts = useAuiState((s) => s.chainOfThought.parts)
  const collapsed = useAuiState((s) => s.chainOfThought.collapsed)
  const running = parts.some((p) => p.status.type === 'running')
  const tools = toolsUsed(parts.map((p) => (p.type === 'tool-call' ? { type: p.type, toolName: p.toolName } : p)))
  return (
    <ChainOfThoughtPrimitive.Root className={`chat-steps${collapsed ? '' : ' open'}`}>
      <ChainOfThoughtPrimitive.AccordionTrigger asChild>
        <Button size="sm" className="chat-steps-h">
          {running ? <IconSpin size={12} /> : <IconChevDown size={12} className="chat-steps-chev" />}
          <span className="chat-steps-t">
            {running ? t('chat.chatSteps.working') : t('chat.chatSteps.worked', { count: parts.length })}
          </span>
          {tools && <span className="chat-steps-tools">{tools}</span>}
        </Button>
      </ChainOfThoughtPrimitive.AccordionTrigger>
      {!collapsed && (
        <ChainOfThoughtPrimitive.Parts>
          {({ part }) =>
            part.type === 'reasoning' ? (
              part.text.trim() ? (
                <p className="chat-step-thought" dir="auto">
                  {part.text}
                </p>
              ) : null
            ) : part.type === 'tool-call' ? (
              <ChatTool
                toolName={part.toolName}
                args={part.args}
                result={part.result}
                isError={part.isError}
                status={part.status}
              />
            ) : null
          }
        </ChainOfThoughtPrimitive.Parts>
      )}
    </ChainOfThoughtPrimitive.Root>
  )
}
