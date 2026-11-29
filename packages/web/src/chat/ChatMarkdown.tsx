import { MarkdownTextPrimitive } from '@assistant-ui/react-markdown'
import remarkGfm from 'remark-gfm'

/**
 * An answer's text as markdown (tables, task lists…), drawn as it streams in. Each text takes the
 * direction of its own words: an English answer reads left to right in the Arabic app.
 */
export function ChatMarkdown() {
  return (
    <div dir="auto">
      <MarkdownTextPrimitive remarkPlugins={[remarkGfm]} className="chat-md" />
    </div>
  )
}
