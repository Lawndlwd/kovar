import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { api } from '../api'
import { IconButton } from '../components/IconButton'
import { Loading } from '../components/Loading'
import { Page } from '../components/Page'
import { PageBar } from '../components/PageBar'
import { PageBody } from '../components/PageBody'
import { Segmented } from '../components/Segmented'
import { Tag } from '../components/Tag'
import { TextArea } from '../components/TextArea'
import { aspectRatio, timecode } from '../helpers/format'
import { linkTargets } from '../helpers/links'
import { canDo, isForbidden, mentionPeople } from '../helpers/studio'
import { fileMarkdown } from '../helpers/upload'
import { wsUrl } from '../helpers/urls'
import { useLibrary } from '../hooks/useLibrary'
import { usePiece } from '../hooks/usePiece'
import { usePieces } from '../hooks/usePieces'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { useUploads } from '../hooks/useUploads'
import { t, language } from '../i18n/t'
import { IconChevDown } from '../icons'
import type { StudioData } from '../types/studio'
import { PageEditor } from './PageEditor'
import { PageTabs } from './PageTabs'
import { PieceBanner } from './PieceBanner'
import { PieceFigure } from './PieceFigure'
import { PieceFilesList } from './PieceFilesList'
import { PieceLog } from './PieceLog'
import { PieceNoAccess } from './PieceNoAccess'
import { PiecePipeline } from './PiecePipeline'
import { PiecePosts } from './PiecePosts'
import { PieceProps } from './PieceProps'

/**
 * One piece, as the design lays it out: its chips and title, a banner with what it waits for, the
 * cut beside its pages, then comments and decisions; on the side its pipeline, properties, posts and
 * files. ↑ ↓ step to the piece before or after it on the board.
 */
export function PieceView({ ws, studio }: { ws: string; studio: StudioData }) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { data, isLoading, error } = usePiece(ws, id)
  const all = usePieces(ws).data ?? []
  const library = useLibrary(ws)
  const write = useStudioWrite(ws)
  const uploads = useUploads(ws)
  const [pageId, setPageId] = useState('')
  const [title, setTitle] = useState<string | null>(null)
  const [pausedAt, setPausedAt] = useState<number | null>(null)
  const [postsOpen, setPostsOpen] = useState(false)
  const [meta, setMeta] = useState<{ ratio: string; length: string } | null>(null)
  // On a phone the page shows one part at a time (kovar.css hides the others; a wide page shows all).
  const [part, setPart] = useState<'text' | 'details' | 'activity'>('text')

  if (isLoading) return <Loading />
  if (isForbidden(error)) return <PieceNoAccess ws={ws} id={id} studio={studio} message={error.message} />
  if (error || !data)
    return (
      <div className="page col g12">
        <Link to={wsUrl(ws, 'studio/pieces')} className="mono-s">
          {t('studio.pieceView.pieces')}
        </Link>
        <p className="lede danger-t">{error?.message ?? t('studio.pieceView.thisPieceIsGone')}</p>
      </div>
    )

  const { piece } = data
  const role = studio.me.role
  const canMake = canDo(role, 'make') && !piece.dropped
  const page = data.pages.find((p) => p.id === pageId) ?? data.pages[0]
  const series = studio.series.find((s) => s.id === piece.seriesId)
  const channel = studio.channels.find((c) => c.id === piece.channelId)
  // The board's order: stage by stage, the last changed first.
  const order = all
    .filter((p) => !p.dropped)
    .toSorted(
      (a, b) =>
        (studio.stages.find((s) => s.id === a.stageId)?.position ?? 0) -
          (studio.stages.find((s) => s.id === b.stageId)?.position ?? 0) || b.updatedAt - a.updatedAt,
    )
  const here = order.findIndex((p) => p.id === piece.id)
  const go = (i: number) => {
    const p = order[i]
    if (p) void navigate(wsUrl(ws, `studio/pieces/${encodeURIComponent(p.id)}`))
  }
  const upload = async (file: File) => {
    const made = await uploads.one(file, { pieceId: piece.id })
    return { url: api.fileUrl(ws, made.id), markdown: fileMarkdown(ws, made) }
  }
  const saveTitle = () => {
    const trimmed = title?.trim()
    setTitle(null)
    if (trimmed && trimmed !== piece.title) void write.run(() => api.patchPiece(ws, piece.id, { title: trimmed }))
  }
  const openPosts = () => {
    setPostsOpen(true)
    document.getElementById('piece-posts')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <Page
      className="piece-page"
      bar={
        <PageBar
          path={[
            <Link key="p" to={wsUrl(ws, 'studio/pieces')} className="pagebar-link">
              {t('common.piecesCaps')}
            </Link>,
            <span key="k" className="pagebar-here">
              {piece.key}
            </span>,
          ]}
          tags={
            <span className="piece-chips">
              {piece.numberLabel && (
                <span className="piece-chip num" dir={channel?.dir}>
                  <bdi>{piece.numberLabel}</bdi>
                </span>
              )}
              {series && <Tag>{series.key}</Tag>}
              <Tag of={piece.format}>
                {piece.format.toLocaleUpperCase(language)}
                {meta ? ` · ${meta.ratio} · ${meta.length}` : ''}
              </Tag>
              {channel && (
                <Tag of={channel.name} dir="auto">
                  {channel.name.toLocaleUpperCase(language)}
                </Tag>
              )}
            </span>
          }
          title={
            canMake ? (
              <TextArea
                aria-label={t('studio.pieceView.title')}
                className="title-in piece-title piece-title-area"
                rows={1}
                autoGrow={400}
                value={title ?? piece.title}
                onChange={(e) => setTitle(e.target.value.replaceAll('\n', ' '))}
                onBlur={saveTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    e.currentTarget.blur()
                  }
                }}
                dir="auto"
              />
            ) : (
              <h1 className="piece-title" dir="auto">
                {piece.title}
              </h1>
            )
          }
          main={
            <PieceBanner
              ws={ws}
              studio={studio}
              piece={piece}
              events={data.events}
              onPosted={openPosts}
              onNumbers={openPosts}
            />
          }
        >
          <span className="pagebar-steps">
            <IconButton
              small
              label={t('studio.pieceView.previousPiece')}
              className="pagebar-step"
              disabled={here <= 0}
              onClick={() => go(here - 1)}
            >
              <IconChevDown style={{ transform: 'rotate(180deg)' }} />
            </IconButton>
            <IconButton
              small
              label={t('studio.pieceView.nextPiece')}
              className="pagebar-step"
              disabled={here < 0 || here >= order.length - 1}
              onClick={() => go(here + 1)}
            >
              <IconChevDown />
            </IconButton>
          </span>
        </PageBar>
      }
    >
      <PageBody columns className={`piece-body show-${part}`}>
        <div className="piece-parts">
          <Segmented
            variant="joined"
            label={t('studio.pieceView.parts')}
            value={part}
            onChange={setPart}
            options={[
              { value: 'text', label: t('studio.pieceView.partText') },
              { value: 'details', label: t('studio.pieceView.partDetails') },
              { value: 'activity', label: t('studio.pieceView.partActivity') },
            ]}
          />
        </div>
        <section className="piece-main">
          <div className="piece-work">
            <PieceFigure
              ws={ws}
              files={data.files}
              comments={data.events.filter((e) => e.kind === 'comment')}
              canAdd={canMake}
              onFiles={(files) => void uploads.start(files, { pieceId: piece.id })}
              onPaused={setPausedAt}
              onMeta={(w, h, seconds) => setMeta({ ratio: aspectRatio(w, h), length: timecode(seconds) })}
            />
            <div className="piece-pages">
              <PageTabs
                ws={ws}
                pieceId={piece.id}
                pages={data.pages}
                current={page?.id ?? ''}
                onPick={setPageId}
                editable={canMake}
              />
              {page && (
                <PageEditor
                  key={page.id}
                  ws={ws}
                  pieceId={piece.id}
                  page={page}
                  people={mentionPeople(studio.members, studio.agents)}
                  links={linkTargets(ws, library.data?.files ?? [], all, studio.stages, piece.id)}
                  members={studio.members}
                  readOnly={!canMake}
                  upload={upload}
                />
              )}
            </div>
            <PieceLog
              ws={ws}
              pieceId={piece.id}
              events={data.events}
              members={studio.members}
              agents={studio.agents}
              me={studio.me.userId}
              canRemoveAny={role === 'owner'}
              pausedAt={pausedAt}
            />
          </div>
        </section>

        <aside className="piece-side l-scroll" aria-label={t('studio.pieceView.aboutThisPiece')}>
          <PiecePipeline studio={studio} piece={piece} events={data.events} />
          <PieceProps ws={ws} studio={studio} piece={piece} createdBy={data.createdBy} canEdit={canMake} />
          <PiecePosts
            ws={ws}
            pieceId={piece.id}
            posts={data.posts}
            numbers={data.numbers}
            postAt={piece.postAt}
            order={channel?.platforms ?? []}
            canPost={canDo(role, 'post')}
            canNumbers={canDo(role, 'numbers')}
            open={postsOpen}
            onOpen={setPostsOpen}
          />
          <PieceFilesList
            ws={ws}
            files={data.files}
            canAdd={canMake}
            uploading={uploads.uploading}
            onFiles={(files) => void uploads.start(files, { pieceId: piece.id })}
          />
        </aside>
      </PageBody>
    </Page>
  )
}
