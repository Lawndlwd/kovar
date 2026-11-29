import { ActionBarPrimitive, ErrorPrimitive, MessagePrimitive } from '@assistant-ui/react'

import { IconButton } from '../components/IconButton'
import { t } from '../i18n/t'
import { IconCheck, IconFile } from '../icons'
import { ChatMarkdown } from './ChatMarkdown'
import { ChatSteps } from './ChatSteps'

/** An answer: each run of its thinking and tools as one line, its text, and copy once it's done. */
export function ChatAssistantMessage() {
  return (
    <MessagePrimitive.Root className="chat-msg ai">
      <div className="chat-answer">
        <MessagePrimitive.Parts components={{ Text: ChatMarkdown, ChainOfThought: ChatSteps }} />
        <MessagePrimitive.Error>
          <ErrorPrimitive.Root className="chat-error" role="alert">
            <ErrorPrimitive.Message />
          </ErrorPrimitive.Root>
        </MessagePrimitive.Error>
      </div>
      <ActionBarPrimitive.Root hideWhenRunning autohide="not-last" className="chat-actions">
        <ActionBarPrimitive.Copy asChild>
          <IconButton small label={t('chat.chatAssistantMessage.copy')}>
            <MessagePrimitive.If copied>
              <IconCheck size={12} />
            </MessagePrimitive.If>
            <MessagePrimitive.If copied={false}>
              <IconFile size={12} />
            </MessagePrimitive.If>
          </IconButton>
        </ActionBarPrimitive.Copy>
      </ActionBarPrimitive.Root>
    </MessagePrimitive.Root>
  )
}
