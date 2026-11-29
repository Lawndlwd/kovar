import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { api } from '../api'
import { Button } from '../components/Button'
import { FilePickButton } from '../components/FilePickButton'
import { Loading } from '../components/Loading'
import { Page } from '../components/Page'
import { PageBar } from '../components/PageBar'
import { PageBody } from '../components/PageBody'
import { PageColumn } from '../components/PageColumn'
import { TextInput } from '../components/TextInput'
import { formatNumber } from '../helpers/format'
import { filesTotal, LIBRARY_FILTER, type LibraryFilter, libraryFiles } from '../helpers/libraryView'
import { canDo, nameOf } from '../helpers/studio'
import { useLibrary } from '../hooks/useLibrary'
import { useNow } from '../hooks/useNow'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { useUploads } from '../hooks/useUploads'
import { t, language } from '../i18n/t'
import { IconSearch, IconTrash, IconUpload } from '../icons'
import type { StudioData } from '../types/studio'
import { FileAside } from './FileAside'
import { LibraryFilters } from './LibraryFilters'
import { LibraryGrid } from './LibraryGrid'
import { UploadProgress } from './UploadProgress'

const ALL = 'all'
const PIECES = 'pieces'

/**
 * The studio drive, as the design draws it: the page bar (where you are, search, + folder, upload),
 * the folders on the left, the chips and the files in the middle, and the chosen file on the right.
 * Drop files anywhere on it to upload them.
 */
export function LibraryView({ ws, studio }: { ws: string; studio: StudioData }) {
  const { data, isLoading, error } = useLibrary(ws)
  const [q, setQ] = useSearchParams()
  const uploads = useUploads(ws)
  const write = useStudioWrite(ws)
  const now = useNow(60_000)
  const [filter, setFilter] = useState<LibraryFilter>(LIBRARY_FILTER)
  const [over, setOver] = useState(false)
  const [naming, setNaming] = useState<string | null>(null)
  const canEdit = canDo(studio.me.role, 'make')
  const folder = q.get('folder') ?? ALL
  const selectedId = q.get('file')

  const link = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(q)
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    return `?${next.toString()}`
  }
  if (isLoading) return <Loading />
  if (error || !data)
    return (
      <div className="page">
        <p className="danger-t">{error?.message ?? t('studio.libraryView.noLibrary')}</p>
      </div>
    )

  const inFolder = data.files.filter((f) =>
    folder === ALL ? true : folder === PIECES ? f.pieceId !== null : f.folderId === folder,
  )
  const shown = libraryFiles(inFolder, filter)
  const selected = data.files.find((f) => f.id === selectedId)
  const target = { folderId: folder !== ALL && folder !== PIECES ? folder : null }
  const upload = (files: File[]) => void uploads.start(files, target)
  const addFolder = async () => {
    const name = naming?.trim()
    setNaming(null)
    if (name) await write.run(() => api.addFolder(ws, name))
  }
  const uploaders = [...new Set(data.files.map((f) => f.uploadedBy))].map((id) => ({
    userId: id,
    name: nameOf(studio.members, id),
  }))

  const folders = [
    { id: ALL, name: t('studio.libraryView.allFiles'), n: data.files.length },
    { id: PIECES, name: t('studio.libraryView.onPieces'), n: data.files.filter((f) => f.pieceId).length },
    ...data.folders.map((f) => ({ id: f.id, name: f.name, n: data.files.filter((x) => x.folderId === f.id).length })),
  ]
  const here = folders.find((f) => f.id === folder) ?? folders[0]

  return (
    <Page
      className="lib-page"
      bar={
        <PageBar
          path={[studio.studio.name.toLocaleUpperCase(language), t('studio.libraryView.library')]}
          title={here?.name ?? t('studio.libraryView.allFiles')}
        >
          <TextInput
            className="lib-search"
            icon={<IconSearch />}
            aria-label={t('studio.libraryView.searchFiles')}
            placeholder={t('studio.libraryView.searchFiles')}
            value={filter.words}
            onChange={(e) => setFilter({ ...filter, words: e.target.value })}
          />
          {canEdit && (
            <>
              <Button className="pv-btn lib-bar-btn" onClick={() => setNaming('')}>
                {t('studio.libraryView.folder')}
              </Button>
              <FilePickButton variant="primary" onPick={upload}>
                <IconUpload />
                {t('studio.libraryView.upload')}
              </FilePickButton>
            </>
          )}
        </PageBar>
      }
    >
      <PageBody
        columns
        className={`lib-cols${over ? ' is-drop' : ''}`}
        onDragOver={(e) => {
          if (!canEdit || !e.dataTransfer.types.includes('Files')) return
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setOver(false)
        }}
        onDrop={(e) => {
          setOver(false)
          const files = [...e.dataTransfer.files]
          if (!canEdit || files.length === 0) return
          e.preventDefault()
          upload(files)
        }}
      >
        <PageColumn as="nav" label={t('studio.libraryView.folders')} className="lib-folders">
          {folders.map((f) => (
            <span key={f.id} className="lib-folder-row">
              <Link
                to={link({ folder: f.id === ALL ? null : f.id, file: null })}
                className={`lib-folder${folder === f.id ? ' on' : ''}`}
                aria-current={folder === f.id || undefined}
              >
                <span className="grow trunc" dir="auto">
                  {f.name}
                </span>
                <span className="lib-folder-n">{formatNumber(f.n)}</span>
              </Link>
              {canEdit && f.id !== ALL && f.id !== PIECES && folder === f.id && (
                <Button
                  size="sm"
                  aria-label={t('studio.libraryView.removeTheFolderName', { name: f.name })}
                  onClick={() =>
                    void write.run(async () => {
                      await api.removeFolder(ws, f.id)
                      return true
                    })
                  }
                >
                  <IconTrash size={12} />
                </Button>
              )}
            </span>
          ))}
          {naming !== null && (
            <form
              className="lib-folder-new"
              onSubmit={(e) => {
                e.preventDefault()
                void addFolder()
              }}
            >
              <TextInput
                compact
                autoFocus
                aria-label={t('studio.libraryView.folderName')}
                placeholder={t('studio.libraryView.folderName')}
                value={naming}
                onChange={(e) => setNaming(e.target.value)}
                onBlur={() => void addFolder()}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setNaming(null)
                }}
              />
            </form>
          )}
        </PageColumn>

        <PageColumn as="section" label={t('common.files')} className="lib-main">
          <LibraryFilters filter={filter} onChange={setFilter} uploaders={uploaders} count={filesTotal(shown)} />
          <UploadProgress uploading={uploads.uploading} />
          {shown.length === 0 ? (
            <div className="lib-drop">
              <span className="lib-drop-arrow" aria-hidden="true">
                <IconUpload size={30} sw={1.2} />
              </span>
              <b>
                {data.files.length === 0
                  ? t('studio.libraryView.dropFilesHereOr')
                  : t('studio.libraryView.noFilesHere')}
              </b>
              {data.files.length === 0 ? (
                <span className="lib-drop-text">
                  {t('studio.libraryView.logosStickersFontsMusic')}
                  {data.storage === 's3'
                    ? t('studio.libraryView.videosGoStraightTo')
                    : t('studio.libraryView.theyAreKeptOn')}
                </span>
              ) : (
                <span className="lib-drop-text">{t('studio.libraryView.nothingMatchesTheseChips')}</span>
              )}
              {canEdit && data.files.length === 0 && (
                <FilePickButton variant="primary" onPick={upload}>
                  {t('studio.libraryView.chooseFiles')}
                </FilePickButton>
              )}
            </div>
          ) : (
            <LibraryGrid
              key={`${folder}|${JSON.stringify(filter)}`}
              ws={ws}
              files={shown}
              members={studio.members}
              now={now}
              linkTo={(id) => link({ file: id })}
              selectedId={selectedId}
            />
          )}
        </PageColumn>

        {selected && (
          <FileAside
            key={selected.id}
            ws={ws}
            studio={studio}
            library={data}
            file={selected}
            onClose={() => {
              const next = new URLSearchParams(q)
              next.delete('file')
              setQ(next)
            }}
          />
        )}
      </PageBody>
    </Page>
  )
}
