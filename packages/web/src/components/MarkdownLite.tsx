import { Fragment } from 'react'

import { embedOf, linksIn } from '../helpers/embeds'
import { mdBlocks } from '../helpers/markdownLite'
import { LinkEmbed } from './markdown/LinkEmbed'
import { MarkdownSpans } from './MarkdownSpans'

/**
 * A short generated page read as markdown (see helpers/markdownLite). Links to workspace files open
 * them; a line's links to something showable (YouTube, a picture, a video, a PDF) show under it.
 */
export function MarkdownLite({ ws, source }: { ws: string; source: string }) {
  return (
    <div className="md-lite">
      {mdBlocks(source).map((b, i) => {
        const key = `${i}:${b.type}`
        if (b.type === 'h')
          return (
            <h3 key={key} className="flabel">
              <MarkdownSpans ws={ws} text={b.text} />
            </h3>
          )
        const embeds = linksIn(b.text).flatMap((l) => {
          const embed = embedOf(l.href, l.text)
          return embed ? [{ ...l, embed }] : []
        })
        return (
          <Fragment key={key}>
            <p className={b.type === 'li' ? 'md-li' : undefined}>
              <MarkdownSpans ws={ws} text={b.text} />
            </p>
            {embeds.map((e) => (
              <span key={e.href} className={b.type === 'li' ? 'md-li-embed' : undefined}>
                <LinkEmbed embed={e.embed} name={e.text} />
              </span>
            ))}
          </Fragment>
        )
      })}
    </div>
  )
}
