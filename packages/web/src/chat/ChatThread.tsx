import { ThreadPrimitive } from '@assistant-ui/react'

import { t } from '../i18n/t'
import { IconSpark } from '../icons'
import { ChatAssistantMessage } from './ChatAssistantMessage'
import { ChatUserMessage } from './ChatUserMessage'
import { ChatWorking } from './ChatWorking'

/** The conversation, following the newest message while it streams. */
export function ChatThread() {
  return (
    <ThreadPrimitive.Root className="chat-thread">
      <ThreadPrimitive.Viewport className="chat-viewport">
        <ThreadPrimitive.Empty>
          <div className="chat-empty col g8">
            <span className="av av-ai av-l" aria-hidden="true">
              <IconSpark size={14} />
            </span>
            <span className="small muted">{t('chat.chatThread.empty')}</span>
          </div>
        </ThreadPrimitive.Empty>
        <ThreadPrimitive.Messages
          components={{ UserMessage: ChatUserMessage, AssistantMessage: ChatAssistantMessage }}
        />
        <ThreadPrimitive.If running>
          <ChatWorking />
        </ThreadPrimitive.If>
      </ThreadPrimitive.Viewport>
    </ThreadPrimitive.Root>
  )
}
