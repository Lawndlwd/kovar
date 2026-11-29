import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Suspense, useRef, useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { useConfirm, useToast } from '../components/Dialog'
import { LazyCodeEditor } from '../components/LazyCodeEditor'
import { SaveStatus } from '../components/SaveStatus'
import { StatusBadge } from '../components/StatusBadge'
import { Trans } from '../components/Trans'
import { errorMessage } from '../helpers/format'
import { t } from '../i18n/t'
import { IconRetry } from '../icons'
import type { SaveState } from '../types/save'
import { jsonError } from './helpers'

/** opencode.json as a code editor: models, providers, MCP servers, plugins, agents, permissions. */
export function OpencodeConfig() {
  const qc = useQueryClient()
  const toast = useToast()
  const confirm = useConfirm()
  const { data, error, refetch } = useQuery({
    queryKey: ['opencode-config'],
    queryFn: api.opencodeConfig,
    staleTime: Infinity,
  })
  const health = useQuery({ queryKey: ['opencode-health'], queryFn: api.opencodeHealth, refetchInterval: 10_000 })
  const [text, setText] = useState<string | null>(null)
  const [base, setBase] = useState(0)
  const [version, setVersion] = useState(0)
  const [state, setState] = useState<Exclude<SaveState, 'error'>>('saved')
  const [restarting, setRestarting] = useState(false)
  // Latest editor text for saves in flight (null until edited or reloaded: then it's `text`).
  const textRef = useRef<string | null>(null)

  const show = (d: { content: string; mtime: number }) => {
    setText(d.content)
    setBase(d.mtime)
    setState('saved')
    setVersion((v) => v + 1)
  }
  // Loaded once; later only on an explicit reload, so a refetch never wipes unsaved edits.
  if (data && text === null) show(data)
  const reload = async () => {
    const r = await refetch()
    if (r.data) {
      textRef.current = r.data.content
      show(r.data)
    }
  }

  const invalid = text === null ? null : jsonError(text)

  const save = async () => {
    const content = textRef.current ?? text ?? ''
    const err = jsonError(content)
    if (err) {
      toast(t('settings.opencodeConfig.notSavedErr', { err }), 'bad')
      return false
    }
    setState('saving')
    try {
      const res = await api.saveOpencodeConfig(content, base)
      setBase(res.mtime)
      setState((textRef.current ?? content) === content ? 'saved' : 'dirty')
      toast(t('settings.opencodeConfig.opencodeJsonSavedRestart'))
      return true
    } catch (caught) {
      setState('dirty')
      const msg = errorMessage(caught)
      if (/changed on disk/i.test(msg)) {
        const ok = await confirm({
          title: t('settings.opencodeConfig.configChangedOnDisk'),
          body: t('settings.opencodeConfig.someoneOrOpencodeAt'),
          confirmLabel: t('settings.opencodeConfig.loadLatest'),
          destructive: true,
        })
        if (ok) await reload()
      } else toast(msg, 'bad')
      return false
    }
  }

  const restart = async () => {
    if (state !== 'saved') {
      const ok = await confirm({
        title: t('settings.opencodeConfig.saveAndRestart'),
        body: t('settings.opencodeConfig.youHaveUnsavedChanges'),
        confirmLabel: t('settings.opencodeConfig.saveAndRestart2'),
      })
      if (!ok || !(await save())) return
    }
    setRestarting(true)
    try {
      const h = await api.restartOpencode()
      qc.setQueryData(['opencode-health'], h)
      toast(h.version ? t('common.aiServerRestartedVersion', { version: h.version }) : t('common.aiServerRestarted'))
    } catch (err) {
      toast(errorMessage(err), 'bad')
    } finally {
      setRestarting(false)
    }
  }

  const format = () => {
    if (invalid || text === null) return
    const pretty = `${JSON.stringify(JSON.parse(text), null, 2)}\n`
    if (pretty === text) return
    setText(pretty)
    textRef.current = pretty
    setState('dirty')
    setVersion((v) => v + 1)
  }

  const h = health.data
  return (
    <section className="card" style={{ gap: 'var(--sp-4)' }} aria-label={t('settings.opencodeConfig.aiServerConfig')}>
      <div className="card-h" style={{ marginBottom: 0 }}>
        <span className="t">{t('settings.opencodeConfig.aiServerOpencodeJson')}</span>
        <span className="row g8">
          {h?.healthy ? (
            <StatusBadge state="ok">
              {t('common.running')}
              {h.version ? t('settings.opencodeConfig.vVersion', { version: h.version }) : ''}
            </StatusBadge>
          ) : health.isLoading ? (
            <StatusBadge state="scheduled">{t('settings.opencodeConfig.checking')}</StatusBadge>
          ) : (
            <StatusBadge state="failed">{t('settings.opencodeConfig.unreachable')}</StatusBadge>
          )}
        </span>
      </div>
      <div className="row between wrap g12">
        <div className="col g4" style={{ minWidth: 0 }}>
          <span className="small muted">
            {t('settings.opencodeConfig.modelsProvidersMcpServers')}
            <a className="link" href="https://opencode.ai/docs/config/" target="_blank" rel="noreferrer">
              {t('settings.opencodeConfig.docs')}
            </a>
          </span>
          <span className="mono-s muted trunc" title={data?.path}>
            {data?.path ?? '…'}
            {data && !data.exists && t('settings.opencodeConfig.notCreatedYet')}
          </span>
        </div>
        <div className="row g8">
          <SaveStatus state={state} style={{ marginInlineEnd: 'var(--sp-1)' }} />
          <Button size="sm" disabled={!!invalid} onClick={format}>
            {t('common.format')}
          </Button>
          <Button size="sm" disabled={state === 'saved'} onClick={() => void reload()}>
            {t('settings.opencodeConfig.revert')}
          </Button>
          <Button size="sm" variant="primary" disabled={state !== 'dirty' || !!invalid} onClick={() => void save()}>
            {t('settings.opencodeConfig.save')}
            <span className="kbd kbd-on-accent">⌘S</span>
          </Button>
          <Button size="sm" variant="soft" busy={restarting} onClick={() => void restart()}>
            {!restarting && <IconRetry size={12} />}
            {restarting ? t('common.restarting') : t('settings.opencodeConfig.restartAiServer')}
          </Button>
        </div>
      </div>
      {error && <span className="help err">{error.message}</span>}
      {invalid && state !== 'saved' && (
        <span className="help err mono-s">{t('settings.opencodeConfig.jsonErrorInvalid', { invalid })}</span>
      )}
      <div className="code-wrap">
        {text === null ? (
          <div className="skel" style={{ height: 420 }} />
        ) : (
          <Suspense fallback={<div className="skel" style={{ height: 420 }} />}>
            <LazyCodeEditor
              key={version}
              value={text}
              ariaLabel={t('common.opencodeJson')}
              onSave={() => void save()}
              onChange={(v) => {
                textRef.current = v
                setText(v)
                setState('dirty')
              }}
            />
          </Suspense>
        )}
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        <Trans k="settings.opencodeConfig.kovarEntries" tags={{ mono: (c) => <span className="mono-s">{c}</span> }} />
      </p>
    </section>
  )
}
