import { Field } from '../components/Field'
import { Segmented } from '../components/Segmented'
import { TagInput } from '../components/TagInput'
import { TextArea } from '../components/TextArea'
import { TextInput } from '../components/TextInput'
import { counterPreview, PLATFORMS, platformLabel } from '../helpers/studio'
import { t } from '../i18n/t'
import type { ChannelInput } from '../types/studio'

const num = (v: string): number | null =>
  v.trim() === '' || Number.isNaN(Number(v)) ? null : Math.max(0, Math.round(Number(v)))

/**
 * One channel's settings: its name and writing direction, what it is about (for the team and the
 * AI: topic, audience, language, voice, pillars), its platforms, pieces a day and running number.
 */
export function ChannelForm({
  value,
  onChange,
  next = 1,
}: {
  value: ChannelInput
  onChange: (v: ChannelInput) => void
  /** The number its next piece gets, for the preview. */
  next?: number
}) {
  const set = (patch: Partial<ChannelInput>) => onChange({ ...value, ...patch })
  const preview = counterPreview(value.counter, next)
  return (
    <div className="col g12 studio-channel-form">
      <div className="row g12 wrap studio-fields">
        <Field label={t('common.name')} style={{ flex: '2 1 200px' }}>
          <TextInput
            value={value.name}
            onChange={(e) => set({ name: e.target.value })}
            placeholder={t('studio.channelForm.englishArabicMain')}
            dir="auto"
          />
        </Field>
        <div className="field" style={{ flex: '1 1 140px' }}>
          <span className="flabel">{t('studio.channelForm.writing')}</span>
          <Segmented
            label={t('studio.channelForm.writingDirection')}
            value={value.dir ?? 'ltr'}
            onChange={(dir) => set({ dir })}
            options={[
              { value: 'ltr', label: t('studio.channelForm.leftToRight') },
              { value: 'rtl', label: t('studio.channelForm.rightToLeft') },
            ]}
          />
        </div>
      </div>
      <div className="col g12 studio-context">
        <Field label={t('studio.channelForm.whatItSAbout')} help={t('studio.channelForm.theTopicTheAngle')}>
          <TextArea
            autoGrow={6}
            value={value.about ?? ''}
            onChange={(e) => set({ about: e.target.value })}
            placeholder={t('studio.channelForm.realCrimeCasesNobody')}
            dir="auto"
          />
        </Field>
        <div className="row g12 wrap studio-fields">
          <Field label={t('studio.channelForm.forWhom')} style={{ flex: '2 1 220px' }}>
            <TextInput
              value={value.audience ?? ''}
              onChange={(e) => set({ audience: e.target.value })}
              placeholder={t('studio.channelForm.curious1834True')}
              dir="auto"
            />
          </Field>
          <Field label={t('studio.channelForm.language')} style={{ flex: '1 1 120px' }}>
            <TextInput
              value={value.language ?? ''}
              onChange={(e) => set({ language: e.target.value })}
              placeholder={t('studio.channelForm.english')}
              dir="auto"
            />
          </Field>
        </div>
        <Field label={t('studio.channelForm.voice')} help={t('studio.channelForm.toneAndStyleWords')}>
          <TextInput
            value={value.voice ?? ''}
            onChange={(e) => set({ voice: e.target.value })}
            placeholder={t('studio.channelForm.calmFactualNoGore')}
            dir="auto"
          />
        </Field>
        <div className="field">
          <span className="flabel">{t('studio.channelForm.pillars')}</span>
          <TagInput
            ariaLabel={t('studio.channelForm.pillars')}
            values={value.pillars ?? []}
            onChange={(pillars) => set({ pillars: pillars.slice(0, 8) })}
            addLabel={t('studio.channelForm.addPillar')}
            placeholder={t('studio.channelForm.coldCasesHeists')}
          />
          <span className="help">{t('studio.channelForm.theFewThemesIt')}</span>
        </div>
      </div>
      <div className="field">
        <span className="flabel">{t('studio.channelForm.platforms')}</span>
        <TagInput
          ariaLabel={t('studio.channelForm.platforms')}
          values={value.platforms}
          onChange={(platforms) => set({ platforms: platforms.map((p) => p.trim().toLowerCase()).filter(Boolean) })}
          suggestions={PLATFORMS.filter((p) => !value.platforms.includes(p))}
          addLabel={t('studio.channelForm.addPlatform')}
          placeholder={t('studio.channelForm.youtubeTiktok')}
        />
        <span className="help">
          {value.platforms.length > 0
            ? value.platforms.map(platformLabel).join(' · ')
            : t('studio.channelForm.whereItsPiecesAre')}
        </span>
      </div>
      <div className="row g12 wrap studio-fields">
        <div className="field" style={{ flex: '1 1 160px' }}>
          <span className="flabel">{t('studio.channelForm.piecesADay')}</span>
          <span className="row g6">
            <TextInput
              compact
              inputMode="numeric"
              aria-label={t('studio.channelForm.atLeast')}
              value={value.perDayMin ?? ''}
              onChange={(e) => set({ perDayMin: num(e.target.value) })}
              placeholder={t('studio.channelForm.min')}
            />
            <span className="muted">{t('studio.channelForm.to')}</span>
            <TextInput
              compact
              inputMode="numeric"
              aria-label={t('studio.channelForm.atMost')}
              value={value.perDayMax ?? ''}
              onChange={(e) => set({ perDayMax: num(e.target.value) })}
              placeholder={t('studio.channelForm.max')}
            />
          </span>
          <span className="help">{t('studio.channelForm.aGoalOptional')}</span>
        </div>
        <Field
          label={t('studio.channelForm.runningNumber')}
          help={
            preview
              ? t('studio.channelForm.nextPiecePreview', { preview })
              : t('studio.channelForm.optionalWriteNWhere')
          }
          style={{ flex: '2 1 220px' }}
        >
          <TextInput
            mono
            value={value.counter ?? ''}
            onChange={(e) => set({ counter: e.target.value || null })}
            placeholder={t('studio.channelForm.caseN')}
            invalid={!!value.counter && !value.counter.includes('{n}')}
          />
        </Field>
      </div>
    </div>
  )
}
