import { Suspense, useRef, useState } from 'react'

import { api, ApiError } from '../api'
import { Button } from '../components/Button'
import { LazyMarkdownEditor } from '../components/LazyMarkdownEditor'
import type { Upload } from '../components/markdown/files'
import { MarkdownLite } from '../components/MarkdownLite'
import { SaveStatus } from '../components/SaveStatus'
import { ago } from '../helpers/dates'
import { errorMessage } from '../helpers/format'
import { nameOf } from '../helpers/studio'
import { useDebouncedSave } from '../hooks/useDebouncedSave'
import { useNow } from '../hooks/useNow'
import { t } from '../i18n/t'
import type { LinkTarget } from '../types/links'
import type { Person } from '../types/people'
import type { Member, PiecePage } from '../types/studio'

/** The page as the editor last loaded it; `n` remounts the editor. */
type Shown = { version: number; body: string; n: number }

const isPage = (v: unknown): v is PiecePage =>
  typeof v === 'object' && v !== null && 'version' in v && 'body' in v && typeof v.body === 'string'

/**
 * One page of a piece, in the page editor (blocks, @mentions, links), saved to the studio as you
 * type. A newer version saved by someone else loads by itself while you aren't typing; if you
 * were, nothing is lost: both versions are offered.
 */
export function PageEditor({
  ws,
  pieceId,
  page,
  people,
  links,
  members,
  readOnly,
  upload,
}: {
  ws: string
  pieceId: string
  page: PiecePage
  people: Person[]
  /** What `[[` links: the studio's files and the other pieces. */
  links?: LinkTarget[]
  members: Member[]
  readOnly: boolean
  /** Stores files dropped or pasted in the page. */
  upload?: Upload
}) {
  const saver = useDebouncedSave<string>(800)
  const now = useNow(60_000)
  const [shown, setShown] = useState<Shown>({ version: page.version, body: page.body, n: 0 })
  const [conflict, setConflict] = useState<{ theirs: PiecePage; mine: string } | null>(null)
  const [error, setError] = useState('')
  // The version our own last save produced: a save in flight while more is typed must not look stale.
  const saved = useRef(page.version)

  // Someone else saved a newer version while we weren't typing: show it.
  if (page.version > shown.version && !saver.pending && !conflict)
    setShown({ version: page.version, body: page.body, n: shown.n + 1 })

  const save = async (body: string, base: number) => {
    try {
      const next = await api.savePage(ws, pieceId, page.id, body, Math.max(base, saved.current))
      saved.current = next.version
      setShown((s) => ({ ...s, version: Math.max(s.version, next.version) }))
      setError('')
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const body409: unknown = err.body
        const theirs = typeof body409 === 'object' && body409 !== null ? Reflect.get(body409, 'current') : undefined
        if (isPage(theirs)) {
          setConflict({ theirs, mine: body })
          return
        }
      }
      setError(errorMessage(err))
      throw err
    }
  }

  const keepMine = async () => {
    if (!conflict) return
    const { theirs, mine } = conflict
    setConflict(null)
    saved.current = theirs.version
    await save(mine, theirs.version).catch(() => {})
  }
  const takeTheirs = () => {
    if (!conflict) return
    saver.cancel()
    saved.current = conflict.theirs.version
    setShown({ version: conflict.theirs.version, body: conflict.theirs.body, n: shown.n + 1 })
    setConflict(null)
  }

  const state = error ? 'error' : saver.pending ? 'saving' : 'saved'
  return (
    <div className="col g8 studio-doc">
      <span className="studio-doc-k">
        <span>{page.name}</span>
        {!readOnly && <SaveStatus state={state} error={error} />}
        {page.updatedBy && (
          <span>
            {t('studio.pageEditor.editedByNameofAgo', {
              nameOf: nameOf(members, page.updatedBy),
              ago: ago(new Date(page.updatedAt), now),
            })}
          </span>
        )}
      </span>
      {conflict && (
        <div className="studio-banner bad col g8" role="alert">
          <b>{t('studio.pageEditor.nameofChangedThisPage', { nameOf: nameOf(members, conflict.theirs.updatedBy) })}</b>
          <span className="small">{t('studio.pageEditor.yourTextIsnT')}</span>
          <span className="row g8">
            <Button size="sm" variant="primary" onClick={() => void keepMine()}>
              {t('studio.pageEditor.keepMine')}
            </Button>
            <Button size="sm" onClick={takeTheirs}>
              {t('studio.pageEditor.takeTheirs')}
            </Button>
          </span>
        </div>
      )}
      {readOnly ? (
        <div className="studio-readonly" dir="auto">
          {page.body.trim() ? (
            <MarkdownLite ws={ws} source={page.body} />
          ) : (
            <span className="small muted">{t('studio.pageEditor.emptyPage')}</span>
          )}
        </div>
      ) : (
        <Suspense fallback={<div className="skel" style={{ height: 200 }} />}>
          <LazyMarkdownEditor
            key={`${page.id}:${shown.n}`}
            value={shown.body}
            people={people}
            {...(links ? { links } : {})}
            {...(upload ? { upload } : {})}
            onChange={(md) => {
              const base = shown.version
              saver.schedule(page.id, md, (body) => save(body, base))
            }}
          />
        </Suspense>
      )}
    </div>
  )
}
