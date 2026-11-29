import type { ToolCallMessagePartProps } from '@assistant-ui/react'

import { t } from '../i18n/t'
import { IconAlert, IconCheck, IconSpin } from '../icons'

/** The most of a tool's output shown at once; the rest is there in the conversation. */
const MAX_OUTPUT = 4000

/** A tool the AI used (a command, a file read or written…): its name and state, opening to what it was given and gave back. */
export function ChatTool({
  toolName,
  args,
  result,
  isError,
  status,
}: Pick<ToolCallMessagePartProps, 'toolName' | 'args' | 'result' | 'isError' | 'status'>) {
  const running = status.type === 'running' || result === undefined
  const output = typeof result === 'string' ? result : result === undefined ? '' : JSON.stringify(result, null, 2)
  const input = JSON.stringify(args, null, 2)
  return (
    <details className={`chat-tool${isError ? ' bad' : ''}`}>
      <summary className="row g8">
        <span className="chat-tool-state" aria-hidden="true">
          {running ? <IconSpin size={12} /> : isError ? <IconAlert size={12} /> : <IconCheck size={12} />}
        </span>
        <span className="mono-s">{toolName}</span>
        <span className="small muted">
          {running ? t('chat.chatTool.running') : isError ? t('chat.chatTool.failed') : t('chat.chatTool.done')}
        </span>
      </summary>
      {input !== '{}' && (
        <>
          <span className="flabel">{t('chat.chatTool.input')}</span>
          <pre className="chat-pre">{input}</pre>
        </>
      )}
      {output && (
        <>
          <span className="flabel">{t('chat.chatTool.output')}</span>
          <pre className="chat-pre">{output.length > MAX_OUTPUT ? `${output.slice(0, MAX_OUTPUT)}…` : output}</pre>
        </>
      )}
    </details>
  )
}
