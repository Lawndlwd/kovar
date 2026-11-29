import { TextButton } from '../components/TextButton'
import { compactNumber } from '../helpers/pieceCard'
import { platformLabel } from '../helpers/studio'
import { t } from '../i18n/t'
import type { Post, PostNumbers } from '../types/studio'
import { PostLinks } from './PostLinks'

const STATE = {
  live: t('studio.piecePosts.state.live'),
  todo: t('studio.piecePosts.state.todo'),
  failed: t('studio.piecePosts.state.failed'),
  gone: t('studio.piecePosts.state.gone'),
}

/**
 * POSTS · YOU POST BY HAND: each platform, whether it's live, and its views a day later (or the time
 * it should go out). "I posted it →" opens the links to paste; kovar never posts for you.
 */
export function PiecePosts({
  ws,
  pieceId,
  posts,
  numbers,
  postAt,
  order,
  canPost,
  canNumbers,
  open,
  onOpen,
}: {
  ws: string
  pieceId: string
  posts: Post[]
  numbers: PostNumbers[]
  postAt: string | null
  /** The channel's platforms, in the order it lists them. */
  order: string[]
  canPost: boolean
  canNumbers: boolean
  open: boolean
  onOpen: (open: boolean) => void
}) {
  if (posts.length === 0) return null
  const rank = (x: string) => (order.includes(x) ? order.indexOf(x) : order.length)
  const at = postAt?.replace('T', ' ').split(' ')[1]?.slice(0, 5) ?? ''
  const views = (p: Post) => {
    const reads = numbers.filter((n) => n.postId === p.id && n.views !== null)
    const r = reads.find((n) => n.hours === 24) ?? reads.at(-1)
    return r?.views != null ? t('studio.piecePosts.viewsAt', { views: compactNumber(r.views), hours: r.hours }) : ''
  }
  const sorted = posts.toSorted((a, b) => rank(a.platform) - rank(b.platform))
  return (
    <section id="piece-posts" className={`piece-card${open ? ' posts-open' : ''}`} aria-label={t('common.posts')}>
      <span className="row between g8">
        <span className="piece-card-k">{t('studio.piecePosts.postsYouPostBy')}</span>
        {(canPost || canNumbers) && (
          <TextButton className="piece-card-link" aria-expanded={open} onClick={() => onOpen(!open)}>
            {open ? t('studio.piecePosts.close') : t('studio.piecePosts.iPostedIt')}
          </TextButton>
        )}
      </span>
      {sorted.map((p) => (
        <span key={p.id} className="piece-post">
          <span className="piece-post-n">{platformLabel(p.platform)}</span>
          <span className={`pchip ${p.state === 'live' ? 'live' : p.state === 'todo' ? 'todo' : 'failed'}`}>
            {STATE[p.state]}
          </span>
          <span className="piece-post-w">{p.state === 'live' ? views(p) : at}</span>
        </span>
      ))}
      {open && (
        <PostLinks
          key={posts.map((p) => `${p.platform}:${p.url ?? ''}`).join('|')}
          ws={ws}
          pieceId={pieceId}
          posts={sorted}
          numbers={numbers}
          canPost={canPost}
          canNumbers={canNumbers}
          embedded
        />
      )}
    </section>
  )
}
