import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router'

import { api } from '../api'
import { Button } from '../components/Button'
import { useConfirm, useToast } from '../components/Dialog'
import { Page } from '../components/Page'
import { PageBar } from '../components/PageBar'
import { PageBody } from '../components/PageBody'
import { Segmented } from '../components/Segmented'
import { TextInput } from '../components/TextInput'
import { Trans } from '../components/Trans'
import { errorMessage } from '../helpers/format'
import { t, language } from '../i18n/t'
import { IconPlus, IconSearch } from '../icons'
import { type Memory, type MemoryFilter, type MemoryPatch, type MemoryScope, MEMORY_TYPES } from '../types/memory'
import { scopeName, TYPE_INFO } from './helpers'
import { MemoryList } from './MemoryList'
import { MemoryPanel } from './MemoryPanel'
import { PromptPreview } from './PromptPreview'

/**
 * What the AI remembers: rules, preferences, habits and facts, global or for this workspace. All plain markdown files the AI
 * reads through kovar's opencode plugin and writes as it learns; edit them here like any page.
 */
export function MemoryView() {
  const { ws = '' } = useParams()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<MemoryFilter>('all')
  const [err, setErr] = useState('')

  // Global memory has no file events (it lives outside the workspace): poll while the page is open.
  const global = useQuery({
    queryKey: ['memory', 'global'],
    queryFn: () => api.memories('global', ws),
    refetchInterval: 5000,
  })
  const local = useQuery({ queryKey: ['memory', 'workspace', ws], queryFn: () => api.memories('workspace', ws) })

  const mParts = (params.get('m') ?? '').split(/:(.*)/s)
  const openScopeRaw = mParts[0] ?? ''
  const openScope: MemoryScope | '' = openScopeRaw === 'global' || openScopeRaw === 'workspace' ? openScopeRaw : ''
  const openFile = mParts[1] ?? ''
  const all = [...(local.data ?? []), ...(global.data ?? [])]
  const open = openFile ? all.find((m) => m.scope === openScope && m.file === openFile) : undefined
  const newParam = params.get('new')
  const newScope: MemoryScope | null = newParam === 'global' || newParam === 'workspace' ? newParam : null

  const show = (next: { m?: string; new?: MemoryScope }) =>
    setParams((p) => {
      for (const k of ['m', 'new']) p.delete(k)
      for (const [k, v] of Object.entries(next)) if (v) p.set(k, v)
      return p
    })
  const close = () => show({})

  const run = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    try {
      setErr('')
      return await fn()
    } catch (caught) {
      const msg = errorMessage(caught)
      setErr(msg)
      toast(msg, 'bad')
      return undefined
    } finally {
      await qc.invalidateQueries({ queryKey: ['memory'] })
    }
  }

  const patch = (m: Memory, p: MemoryPatch) =>
    run(async () => {
      const next = await api.updateMemory(m.scope, ws, m.file, p)
      if (next.file !== m.file) show({ m: `${m.scope}:${next.file}` })
      return next
    })

  const remove = async (m: Memory) => {
    const ok = await confirm({
      title: t('memory.memoryView.deleteThisMemory'),
      body: (
        <Trans
          k="memory.memoryView.deleteBody"
          params={{ title: m.title, file: m.file }}
          tags={{ b: (c) => <b>{c}</b>, file: (c) => <span className="mono-s">{c}</span> }}
        />
      ),
      confirmLabel: t('memory.memoryView.deleteMemory'),
      destructive: true,
    })
    if (!ok) return
    await run(async () => {
      if (open?.file === m.file && open.scope === m.scope) close()
      await api.deleteMemory(m.scope, ws, m.file)
      toast(t('memory.memoryView.deletedTitle', { title: m.title }), 'quiet')
    })
  }

  const matches = (m: Memory) => {
    if (filter !== 'all' && m.type !== filter) return false
    const q = query.trim().toLowerCase()
    return !q || `${m.title}\n${m.description ?? ''}\n${m.body}`.toLowerCase().includes(q)
  }
  const shownLocal = (local.data ?? []).filter(matches)
  const shownGlobal = (global.data ?? []).filter(matches)
  const loading = global.isLoading || local.isLoading
  const panelOpen = !!open || !!newScope

  return (
    <Page
      bar={
        <PageBar
          path={[ws.toLocaleUpperCase(language), t('memory.memoryView.memory')]}
          title={t('common.memory')}
          sub={<Trans k="memory.memoryView.lede" tags={{ b: (c) => <b>{c}</b> }} />}
          main={
            <Segmented<MemoryFilter>
              label={t('memory.memoryView.type')}
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: t('memory.memoryView.all') },
                ...MEMORY_TYPES.map((type) => ({
                  value: type,
                  label: t('memory.memoryView.labelS', { label: TYPE_INFO[type].label }),
                })),
              ]}
            />
          }
        >
          <TextInput
            className="mem-search"
            icon={<IconSearch size={14} />}
            placeholder={t('memory.memoryView.searchMemories')}
            aria-label={t('memory.memoryView.searchMemories2')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button variant="primary" data-tour="new-memory" onClick={() => show({ new: 'global' })}>
            <IconPlus size={13} />
            {t('memory.memoryView.newMemory')}
          </Button>
        </PageBar>
      }
      panel={
        open ? (
          <MemoryPanel
            key={`${open.scope}:${open.file}`}
            ws={ws}
            memory={open}
            onPatch={(p) => patch(open, p)}
            onCreate={async () => {}}
            onClose={close}
            error={err}
            onDelete={() => void remove(open)}
          />
        ) : newScope ? (
          <MemoryPanel
            key={`new:${newScope}`}
            ws={ws}
            draft={{ scope: newScope, title: '', type: 'preference', description: '', pinned: false, body: '' }}
            onPatch={async () => {}}
            onDelete={() => {}}
            onClose={close}
            error={err}
            onCreate={async (d) => {
              const m = await run(() =>
                api.createMemory(d.scope, ws, {
                  title: d.title,
                  type: d.type,
                  description: d.description.trim() || undefined,
                  pinned: d.pinned,
                  body: d.body,
                }),
              )
              if (m) show({ m: `${m.scope}:${m.file}` })
            }}
          />
        ) : undefined
      }
    >
      <PageBody className="page col g24">
        {loading ? (
          <div className="skel" style={{ height: 180 }} />
        ) : (
          <>
            <MemoryList
              title={scopeName('workspace', ws)}
              meta={t('memory.memoryView.wsKovarMemory', { ws })}
              items={shownLocal}
              total={local.data?.length ?? 0}
              openFile={openScope === 'workspace' ? openFile : undefined}
              onOpen={(m) => show({ m: `workspace:${m.file}` })}
              onDelete={(m) => void remove(m)}
              onNew={() => show({ new: 'workspace' })}
            />
            <MemoryList
              title={scopeName('global', ws)}
              meta={t('memory.memoryView.kovarMemory')}
              items={shownGlobal}
              total={global.data?.length ?? 0}
              openFile={openScope === 'global' ? openFile : undefined}
              onOpen={(m) => show({ m: `global:${m.file}` })}
              onDelete={(m) => void remove(m)}
              onNew={() => show({ new: 'global' })}
            />
          </>
        )}

        <PromptPreview ws={ws} />
        {err && !panelOpen && <span className="help err">{err}</span>}
      </PageBody>
    </Page>
  )
}
