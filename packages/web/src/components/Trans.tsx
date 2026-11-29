import { Fragment, type ReactNode } from 'react'

import { interpolate, type RichPart, richParts } from '../helpers/i18n'
import { template } from '../i18n/t'
import type { MessageParams, TextKey } from '../types/i18n'

/**
 * A message with markup in it, as one sentence: "Delete <b>{title}</b>?" renders each `<b>…</b>` with
 * `tags.b`. Placeholders are filled inside the text only, so a value can't add tags of its own.
 */
export function Trans({
  k,
  params,
  tags,
}: {
  k: TextKey
  params?: MessageParams
  tags: Record<string, (children: ReactNode) => ReactNode>
}) {
  const render = (parts: RichPart[]): ReactNode =>
    parts.map((part, i) =>
      typeof part === 'string' ? (
        interpolate(part, params)
      ) : (
        // oxlint-disable-next-line react/no-array-index-key -- a message's parts are fixed text: they never move
        <Fragment key={i}>{tags[part.tag]?.(render(part.parts)) ?? render(part.parts)}</Fragment>
      ),
    )
  return <>{render(richParts(template(k)))}</>
}
