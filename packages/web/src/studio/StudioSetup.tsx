import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { Field } from '../components/Field'
import { PageBar } from '../components/PageBar'
import { Select } from '../components/Select'
import { TextInput } from '../components/TextInput'
import { KINDS } from '../helpers/studio'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import { IconCheck } from '../icons'
import { InviteForm } from '../settings/InviteForm'
import type { ChannelInput, SeriesInput } from '../types/studio'
import { ChannelForm } from './ChannelForm'
import { StorageInfo } from './StorageInfo'

const STEPS = [
  t('studio.studioSetup.stepName.name'),
  t('studio.studioSetup.stepName.channels'),
  t('studio.studioSetup.stepName.series'),
  t('studio.studioSetup.stepName.storage'),
  t('studio.studioSetup.stepName.invite'),
]
/** Each step in a word, for the Next button. */
const STEPS_SHORT = [
  t('studio.studioSetup.stepWord.name'),
  t('studio.studioSetup.stepWord.channels'),
  t('studio.studioSetup.stepWord.series'),
  t('studio.studioSetup.stepWord.storage'),
  t('studio.studioSetup.stepWord.invite'),
]

/** The step that creates the studio: after it, storage and invites work on the saved studio. */
const CREATE_AT = 2

/** A channel being set up: no id until it is saved, so a local one for the list and its series. */
type DraftChannel = { draft: string; value: ChannelInput }

const newChannel = (name = ''): DraftChannel => ({
  draft: crypto.randomUUID(),
  value: { name, dir: 'ltr', counter: null, platforms: ['youtube'], about: '' },
})

/** A series being set up: the kind it came from, and the draft channel it posts to. */
type DraftSeries = SeriesInput & { kind: string; channel: string }

/**
 * Turns a workspace into a studio, as the design's five steps: its name and what it makes, its
 * channels, its series and their templates (the studio is created on leaving this one), then where
 * its files are kept and who to invite. Every choice can be changed later in Settings.
 */
export function StudioSetup({ ws, onDone }: { ws: string; onDone: () => void }) {
  const [step, setStep] = useState(0)
  const [name, setName] = useState(ws)
  const [kinds, setKinds] = useState<string[]>(['video'])
  const [channels, setChannels] = useState<DraftChannel[]>(() => [newChannel(t('studio.studioSetup.mainChannel'))])
  const [series, setSeries] = useState<DraftSeries[]>([])
  const [created, setCreated] = useState(false)
  const write = useStudioWrite(ws)

  const setSeriesAt = (i: number, patch: Partial<DraftSeries>) => {
    const cur = series[i]
    if (cur) setSeries(series.with(i, { ...cur, ...patch }))
  }
  const toSeries = () => {
    const picked = KINDS.filter((k) => kinds.includes(k.id))
    const channel = channels[0]?.draft ?? ''
    setSeries(
      picked.map((k) => ({
        key: k.series.key,
        name: k.series.name,
        format: k.series.format,
        pages: k.series.pages,
        kind: k.id,
        channel,
      })),
    )
  }
  const ready = [
    name.trim() !== '' && kinds.length > 0,
    channels.length > 0 &&
      channels.every((c) => c.value.name.trim() && c.value.platforms.length > 0 && c.value.about?.trim()),
    series.length > 0 && series.every((s) => s.name.trim() && /^[A-Z][A-Z0-9]{0,7}$/.test(s.key)),
    true,
    true,
  ][step]

  const finish = async () => {
    const ok = await write.run(async () => {
      await api.createStudio(ws, name.trim())
      const ids = new Map<string, string>()
      for (const c of channels) ids.set(c.draft, (await api.addChannel(ws, c.value)).id)
      const first = ids.get(channels[0]?.draft ?? '') ?? null
      for (const { channel, kind: _kind, ...s } of series)
        await api.addSeries(ws, { ...s, channelId: ids.get(channel) ?? first })
      return true
    })
    if (ok) {
      setCreated(true)
      setStep(CREATE_AT + 1)
    }
  }

  const next = () => {
    if (step === 0) toSeries()
    if (step === CREATE_AT && !created) void finish()
    else if (step < STEPS.length - 1) setStep(step + 1)
    else onDone()
  }
  const nextLabel =
    step === STEPS.length - 1
      ? t('studio.studioSetup.openTheStudio')
      : step === CREATE_AT && !created
        ? t('studio.studioSetup.createTheStudio')
        : t('studio.studioSetup.nextStep', { step: STEPS_SHORT[step + 1] ?? '' })

  return (
    <div className="setup">
      <PageBar path={[t('studio.studioSetup.newStudio')]}>
        <span className="setup-step">{t('studio.studioSetup.stepOf', { step: step + 1, total: STEPS.length })}</span>
      </PageBar>
      <div className="setup-body">
        <ol className="setup-steps" aria-label={t('studio.studioSetup.steps')}>
          {STEPS.map((label, i) => (
            <li
              key={label}
              className={i === step ? 'on' : i < step ? 'done' : ''}
              aria-current={i === step || undefined}
            >
              <span className="dot">{i < step ? <IconCheck size={10} /> : i + 1}</span>
              {label}
            </li>
          ))}
        </ol>
        <section className="setup-main">
          {step === 0 && (
            <section className="col g20">
              <div className="col g6">
                <h1 className="setup-h">{t('studio.studioSetup.startAStudio')}</h1>
                <p className="setup-lede">{t('studio.studioSetup.onePlaceForEverything')}</p>
              </div>
              <Field label={t('studio.studioSetup.studioName')}>
                <TextInput autoFocus value={name} onChange={(e) => setName(e.target.value)} dir="auto" />
              </Field>
              <div className="field">
                <span className="flabel">{t('studio.studioSetup.whatDoYouMake')}</span>
                <div className="studio-kinds">
                  {KINDS.map((k) => {
                    const on = kinds.includes(k.id)
                    return (
                      <Button
                        key={k.id}
                        className={`studio-kind${on ? ' on' : ''}`}
                        aria-pressed={on}
                        onClick={() => setKinds(on ? kinds.filter((x) => x !== k.id) : [...kinds, k.id])}
                      >
                        <span className="row g8">
                          <span className={`checkbox${on ? ' on' : ''}`} aria-hidden="true">
                            {on && <IconCheck size={11} sw={2.2} />}
                          </span>
                          <b>{k.name}</b>
                        </span>
                        <span className="small muted">{k.desc}</span>
                      </Button>
                    )
                  })}
                </div>
                <span className="help">{t('studio.studioSetup.everyStudioStartsWith')}</span>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="col g20">
              <div className="col g6">
                <h1 className="setup-h">{t('studio.studioSetup.yourChannels')}</h1>
                <p className="setup-lede">{t('studio.studioSetup.aChannelIsOne')}</p>
              </div>
              {channels.map((c) => (
                <div key={c.draft} className="setup-card col g12">
                  <ChannelForm
                    value={c.value}
                    onChange={(value) => setChannels(channels.map((x) => (x.draft === c.draft ? { ...x, value } : x)))}
                  />
                  {channels.length > 1 && (
                    <Button
                      size="sm"
                      className="self-start"
                      onClick={() => setChannels(channels.filter((x) => x !== c))}
                    >
                      {t('studio.studioSetup.removeThisChannel')}
                    </Button>
                  )}
                </div>
              ))}
              <Button className="self-start setup-add" onClick={() => setChannels([...channels, newChannel()])}>
                {t('studio.studioSetup.anotherChannel')}
              </Button>
            </section>
          )}

          {step === 2 && (
            <section className="col g20">
              <div className="col g6">
                <h1 className="setup-h">{t('studio.studioSetup.yourSeries')}</h1>
                <p className="setup-lede">{t('studio.studioSetup.aSeriesIsA')}</p>
              </div>
              {series.map((s, i) => (
                <div key={s.kind} className="setup-card col g12">
                  <div className="row g12 wrap studio-fields">
                    <Field label={t('common.name')} style={{ flex: '2 1 200px' }}>
                      <TextInput value={s.name} onChange={(e) => setSeriesAt(i, { name: e.target.value })} dir="auto" />
                    </Field>
                    <Field
                      label={t('studio.studioSetup.key')}
                      help={t('studio.studioSetup.n18LettersOr')}
                      style={{ flex: '1 1 100px' }}
                    >
                      <TextInput
                        mono
                        value={s.key}
                        invalid={!/^[A-Z][A-Z0-9]{0,7}$/.test(s.key)}
                        onChange={(e) => setSeriesAt(i, { key: e.target.value.toUpperCase() })}
                      />
                    </Field>
                    <div className="field" style={{ flex: '1 1 160px' }}>
                      <span className="flabel">{t('common.channel')}</span>
                      {channels.length > 1 ? (
                        <Select
                          ariaLabel={t('common.channel')}
                          value={channels.some((c) => c.draft === s.channel) ? s.channel : channels[0]?.draft}
                          onChange={(v) => setSeriesAt(i, { channel: v })}
                          options={channels.map((c, j) => ({
                            value: c.draft,
                            label: c.value.name || t('studio.studioSetup.channelN', { n: j + 1 }),
                          }))}
                        />
                      ) : (
                        <span className="studio-static" dir="auto">
                          {channels[0]?.value.name}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="small muted">
                    {t('studio.studioSetup.startsWith', { pages: (s.pages ?? []).map((p) => p.name).join(', ') })}
                  </span>
                </div>
              ))}
            </section>
          )}

          {step === 3 && (
            <section className="col g20">
              <div className="col g6">
                <h1 className="setup-h">{t('studio.studioSetup.whereFilesAreKept')}</h1>
                <p className="setup-lede">{t('studio.studioSetup.pagesCommentsAndLists')}</p>
              </div>
              <StorageInfo />
            </section>
          )}

          {step === 4 && (
            <section className="col g20">
              <div className="col g6">
                <h1 className="setup-h">{t('studio.studioSetup.inviteYourTeam')}</h1>
                <p className="setup-lede">{t('studio.studioSetup.eachPersonGetsA')}</p>
              </div>
              <InviteForm canEmail />
            </section>
          )}

          <div className="setup-foot">
            {step === 0 ? (
              <span />
            ) : (
              <Button
                className="setup-back"
                disabled={created && step <= CREATE_AT + 1}
                onClick={() => setStep(step - 1)}
              >
                {t('studio.studioSetup.back')}
              </Button>
            )}
            <Button variant="primary" className="setup-next" busy={write.busy} disabled={!ready} onClick={next}>
              {nextLabel}
            </Button>
          </div>
        </section>
      </div>
    </div>
  )
}
