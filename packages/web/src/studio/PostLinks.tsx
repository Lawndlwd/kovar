import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { Field } from '../components/Field'
import { TextInput } from '../components/TextInput'
import { platformLabel } from '../helpers/studio'
import { checkpointLabel } from '../helpers/studioStats'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { displayLocale, t } from '../i18n/t'
import type { Post, PostNumbers } from '../types/studio'
import { PostNumbersForm } from './PostNumbersForm'

/**
 * "I posted it": you post the piece yourself on each platform, then paste its links here. Once every
 * platform has one, the piece moves to Live. kovar never posts for you. Live posts show their
 * numbers (read by an agent with an analytics tool, or typed).
 */
export function PostLinks({
  ws,
  pieceId,
  posts,
  numbers,
  canPost,
  canNumbers,
  embedded = false,
}: {
  ws: string
  pieceId: string
  posts: Post[]
  numbers: PostNumbers[]
  canPost: boolean
  canNumbers: boolean
  /** Inside the piece page's Posts card: no box or heading of its own. */
  embedded?: boolean
}) {
  const write = useStudioWrite(ws)
  const [links, setLinks] = useState<Record<string, string>>(() =>
    Object.fromEntries(posts.map((p) => [p.platform, p.url ?? ''])),
  )
  if (posts.length === 0) return null
  const changed = posts.some((p) => (links[p.platform] ?? '') !== (p.url ?? ''))
  return (
    <section
      className={embedded ? 'col g12' : 'col g12 studio-box'}
      aria-label={embedded ? t('studio.postLinks.postLinks') : t('common.posts')}
    >
      {!embedded && (
        <div className="row between g8">
          <h3 className="studio-h">{t('common.posts')}</h3>
          <span className="mono-s muted">
            {t('studio.postLinks.filtercountPostscountLive', {
              live: posts.filter((p) => p.state === 'live').length,
              total: posts.length,
            })}
          </span>
        </div>
      )}
      {canPost ? (
        <form
          className="col g12"
          onSubmit={(e) => {
            e.preventDefault()
            void write.run(() => api.setPostLinks(ws, pieceId, links))
          }}
        >
          {posts.map((p) => (
            <Field key={p.id} label={platformLabel(p.platform)}>
              <TextInput
                mono
                value={links[p.platform] ?? ''}
                onChange={(e) => setLinks({ ...links, [p.platform]: e.target.value })}
                placeholder={t('studio.postLinks.httpsPasteTheLink')}
                inputMode="url"
              />
            </Field>
          ))}
          <Button type="submit" variant="primary" busy={write.busy} disabled={!changed}>
            {t('studio.postLinks.iPostedIt')}
          </Button>
        </form>
      ) : (
        <ul className="col g6">
          {posts.map((p) => (
            <li key={p.id} className="row g8 small">
              <b>{platformLabel(p.platform)}</b>
              {p.url ? (
                <a href={p.url} target="_blank" rel="noreferrer noopener">
                  {p.url}
                </a>
              ) : (
                <span className="muted">{t('studio.postLinks.notPostedYet')}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {posts
        .filter((p) => p.state === 'live')
        .map((p) => {
          const rows = numbers.filter((x) => x.postId === p.id).toSorted((a, b) => a.hours - b.hours)
          return (
            <div key={p.id} className="col g6">
              <span className="mono-s muted">
                {t('studio.postLinks.numbersPlatformlabel', { platformLabel: platformLabel(p.platform) })}
              </span>
              {rows.length === 0 ? (
                <span className="small muted">{t('studio.postLinks.noneYetAnAgent')}</span>
              ) : (
                <table className="tbl studio-numbers">
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.hours}>
                        <td className="mono-s">{checkpointLabel(r.hours)}</td>
                        <td>
                          {r.views?.toLocaleString(displayLocale) ?? '—'}
                          {t('studio.postLinks.views')}
                        </td>
                        <td>
                          {r.likes?.toLocaleString(displayLocale) ?? '—'}
                          {t('studio.postLinks.likes')}
                        </td>
                        <td className="mono-s muted">
                          {r.source === 'manual' ? t('studio.postLinks.typed') : r.source}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {canNumbers && <PostNumbersForm ws={ws} pieceId={pieceId} postId={p.id} />}
            </div>
          )
        })}
    </section>
  )
}
