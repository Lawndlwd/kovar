import type { ReactNode } from 'react'

import type { LinkTarget } from '../../types/links'
import type { Person } from '../../types/people'
import type { SlashCommand } from './slashCommands'

/** `@` mentions a person; `[[` links a file or a piece; `/` inserts a block. */
export type Trigger = {
  kind: '@' | '[[' | '/'
  query: string
  /** Document range the pick replaces (the trigger and the query typed after it). */
  from: number
  to: number
}

export type PickItem = {
  key: string
  icon: ReactNode
  text: ReactNode
  meta: string
} & ({ person: Person } | { link: LinkTarget } | { command: SlashCommand })

export type Live = {
  people: Person[]
}
