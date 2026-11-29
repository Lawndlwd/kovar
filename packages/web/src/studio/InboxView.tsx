import { Link, useSearchParams } from 'react-router'

import { Loading } from '../components/Loading'
import { Page } from '../components/Page'
import { PageBar } from '../components/PageBar'
import { PageBody } from '../components/PageBody'
import { PageColumn } from '../components/PageColumn'
import { Segmented } from '../components/Segmented'
import { INBOX_KIND, inboxTone, needsYou, saysText, shortWhen } from '../helpers/inboxView'
import { useInbox } from '../hooks/useInbox'
import { useNarrow } from '../hooks/useNarrow'
import { useNow } from '../hooks/useNow'
import { usePieces } from '../hooks/usePieces'
import { t, language } from '../i18n/t'
import { IconCheck } from '../icons'
import type { StudioData } from '../types/studio'
import { InboxDetail } from './InboxDetail'
import { PhoneToday } from './PhoneToday'

type Tab = 'needs' | 'all' | 'done'

/**
 * What waits for you, as the design lays it out: the list on the left (Needs you, All, Done) and the
 * one you picked on the right, with what was said and the buttons to decide. Decisions and posts
 * leave by themselves once handled; told items you mark done. On a phone it opens on Today.
 */
export function InboxView({ ws, studio }: { ws: string; studio: StudioData }) {
  const [q, setQ] = useSearchParams()
  const now = useNow(60_000)
  const tab: Tab = q.get('tab') === 'all' ? 'all' : q.get('tab') === 'done' ? 'done' : 'needs'
  const open = useInbox(ws)
  const done = useInbox(ws, tab === 'done', true)
  const pieces = usePieces(ws).data ?? []
  const narrow = useNarrow()
  if (open.isLoading) return <Loading />
  const waiting = (open.data ?? []).filter(needsYou)
  const items = tab === 'needs' ? waiting : tab === 'all' ? (open.data ?? []) : (done.data ?? [])
  const picked = items.find((i) => i.id === q.get('item')) ?? items[0]
  const making = pieces.filter(
    (p) => !p.dropped && studio.stages.find((s) => s.id === p.stageId)?.kind === 'make',
  ).length
  // A phone opens on Today: the channels' day and what needs you, each card opening its piece.
  if (narrow && tab === 'needs' && !q.get('item'))
    return <PhoneToday ws={ws} studio={studio} items={waiting} pieces={pieces} now={now} />
  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(q)
    if (v === null) next.delete(k)
    else next.set(k, v)
    if (k === 'tab') next.delete('item')
    setQ(next)
  }

  return (
    <Page
      bar={
        <PageBar
          path={[studio.studio.name.toLocaleUpperCase(language), t('studio.inboxView.inbox')]}
          title={t('studio.inboxView.inbox2')}
          aside={
            <Segmented<Tab>
              variant="tabs"
              label={t('studio.inboxView.filter')}
              value={tab}
              onChange={(item) => set('tab', item === 'needs' ? null : item)}
              options={[
                { value: 'needs', label: t('studio.inboxView.needsYouWaitingcount', { count: waiting.length }) },
                { value: 'all', label: t('studio.inboxView.all') },
                { value: 'done', label: t('common.done') },
              ]}
            />
          }
        />
      }
    >
      <PageBody columns className="inbox">
        <PageColumn as="section" label={t('studio.inboxView.inbox2')} className="inbox-list">
          {open.error && <p className="small danger-t inbox-pad">{open.error.message}</p>}
          {items.length === 0 && tab !== 'done' && (
            <div className="inbox-zero">
              <span className="inbox-zero-i" aria-hidden="true">
                <IconCheck size={20} />
              </span>
              <b>{t('studio.inboxView.nothingNeedsYou')}</b>
              <span>{t('studio.inboxView.noScriptToApprove')}</span>
            </div>
          )}
          {items.length === 0 && tab === 'done' && (
            <p className="small muted inbox-pad">{t('studio.inboxView.nothingClearedInThe')}</p>
          )}
          <ul className="inbox-items">
            {items.map((i) => (
              <li key={i.id}>
                <Link
                  to={`?${new URLSearchParams({ ...(tab === 'needs' ? {} : { tab }), item: i.id }).toString()}`}
                  className={`inbox-item${picked?.id === i.id ? ' on' : ''}`}
                  replace
                >
                  <span className={`inbox-dot ${tab === 'done' ? 'quiet' : inboxTone(i.kind)}`} aria-hidden="true" />
                  <span className="inbox-item-t">
                    <span className="inbox-item-k">
                      {INBOX_KIND[i.kind]}
                      {i.key ? ` · ${i.key}` : ''}
                    </span>
                    <span className="inbox-item-n" dir="auto">
                      {saysText(i.kind) ? i.text : i.title}
                    </span>
                  </span>
                  <span className="inbox-item-w">{shortWhen(i.at, now)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </PageColumn>
        <PageColumn as="section" label={t('studio.inboxView.selected')} className="inbox-detail">
          {picked ? (
            <InboxDetail key={picked.id} ws={ws} studio={studio} item={picked} done={tab === 'done'} now={now} />
          ) : (
            <span className="inbox-caught-up">
              {t('studio.inboxView.allCaughtUp')}
              {making ? t('studio.inboxView.piecesStillMovingMaking', { making }) : ''}
            </span>
          )}
        </PageColumn>
      </PageBody>
    </Page>
  )
}
