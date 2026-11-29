import { ComposerPrimitive, ThreadPrimitive, useAui, useAuiState } from '@assistant-ui/react'
import type { CommandInfo } from '@opencode/client'

import { Button } from '../components/Button'
import { MenuItem } from '../components/MenuItem'
import { focusOnOpen } from '../helpers/touch'
import { t } from '../i18n/t'
import { IconArrowUp } from '../icons'

/** How many commands the "/" list shows. */
const MAX_COMMANDS = 8

/**
 * Where the person writes: Enter sends, Shift+Enter is a new line, and while the AI works the send
 * button stops it. Typing "/" lists the AI server's commands; picking one writes it in.
 */
export function ChatComposer({ commands }: { commands: readonly CommandInfo[] }) {
  const text = useAuiState((s) => s.composer.text)
  const aui = useAui()
  const slash = /^\/(\S*)$/.exec(text)
  const matches = slash ? commands.filter((c) => c.name.startsWith(slash[1] ?? '')).slice(0, MAX_COMMANDS) : []
  return (
    <ComposerPrimitive.Root className="chat-composer">
      {matches.length > 0 && (
        <div className="chat-slash pop" role="menu" aria-label={t('chat.chatComposer.commands')}>
          {matches.map((c) => (
            <MenuItem key={c.name} onClick={() => aui.composer().setText(`/${c.name} `)}>
              <span className="mono-s">/{c.name}</span>
              {c.description && <span className="small muted trunc">{c.description}</span>}
            </MenuItem>
          ))}
        </div>
      )}
      <ComposerPrimitive.Input
        className="chat-input"
        placeholder={t('chat.chatComposer.placeholder')}
        aria-label={t('chat.chatComposer.message')}
        dir="auto"
        rows={1}
        autoFocus={focusOnOpen}
      />
      <ThreadPrimitive.If running={false}>
        <ComposerPrimitive.Send asChild>
          <Button size="sm" aria-label={t('chat.chatComposer.send')}>
            <IconArrowUp size={14} />
          </Button>
        </ComposerPrimitive.Send>
      </ThreadPrimitive.If>
      <ThreadPrimitive.If running>
        <ComposerPrimitive.Cancel asChild>
          <Button size="sm" variant="ghost">
            {t('chat.chatComposer.stop')}
          </Button>
        </ComposerPrimitive.Cancel>
      </ThreadPrimitive.If>
    </ComposerPrimitive.Root>
  )
}
