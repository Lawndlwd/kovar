import { MessagePrimitive } from '@assistant-ui/react'

/** What the person wrote. */
export function ChatUserMessage() {
  return (
    <MessagePrimitive.Root className="chat-msg user">
      <div className="chat-bubble" dir="auto">
        <MessagePrimitive.Parts />
      </div>
    </MessagePrimitive.Root>
  )
}
