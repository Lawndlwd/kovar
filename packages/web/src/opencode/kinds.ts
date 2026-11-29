import { t } from '../i18n/t'
import type { LibraryKind } from '../types/opencode'

export const KINDS: Array<{ kind: LibraryKind; title: string; one: string; help: string; docs: string }> = [
  {
    kind: 'agent',
    title: t('opencode.kinds.agents'),
    one: 'agent',
    help: t('opencode.kinds.specialisedAssistantsFrontmatterDescript'),
    docs: 'https://opencode.ai/docs/agents/',
  },
  {
    kind: 'command',
    title: t('opencode.kinds.commands'),
    one: 'command',
    help: t('opencode.kinds.reusablePromptsYouRun'),
    docs: 'https://opencode.ai/docs/commands/',
  },
  {
    kind: 'skill',
    title: t('opencode.kinds.skills'),
    one: 'skill',
    help: t('opencode.kinds.knowHowTheAi'),
    docs: 'https://opencode.ai/docs/skills/',
  },
]
