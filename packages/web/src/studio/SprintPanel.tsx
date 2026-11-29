import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { DatePicker } from '../components/DatePicker'
import { useConfirm } from '../components/Dialog'
import { Field } from '../components/Field'
import { IconButton } from '../components/IconButton'
import { TextArea } from '../components/TextArea'
import { TextInput } from '../components/TextInput'
import { addDays, ymd } from '../helpers/dates'
import { focusOnOpen } from '../helpers/touch'
import { usePanelEscape } from '../hooks/usePanelEscape'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'
import { IconCross } from '../icons'
import type { Sprint, SprintInput } from '../types/studio'

/** A sprint's name, dates, goal and target number, in a side panel; a new one when `sprint` is undefined. */
export function SprintPanel({
  ws,
  sprint,
  onSaved,
  onClose,
}: {
  ws: string
  sprint?: Sprint
  onSaved: (id: string) => void
  onClose: () => void
}) {
  const [value, setValue] = useState<SprintInput>(() =>
    sprint
      ? {
          name: sprint.name,
          starts: sprint.starts,
          ends: sprint.ends,
          goal: sprint.goal,
          target: sprint.target,
          targetLabel: sprint.targetLabel,
        }
      : {
          name: '',
          starts: ymd(new Date()),
          ends: ymd(addDays(new Date(), 29)),
          goal: '',
          target: null,
          targetLabel: '',
        },
  )
  const write = useStudioWrite(ws)
  const confirm = useConfirm()
  const set = (patch: Partial<SprintInput>) => setValue({ ...value, ...patch })
  const valid = value.name.trim() !== '' && value.ends >= value.starts
  const save = async () => {
    if (!valid) return
    const made = await write.run(() => (sprint ? api.updateSprint(ws, sprint.id, value) : api.addSprint(ws, value)))
    if (made) onSaved(made.id)
  }
  const remove = async () => {
    if (!sprint) return
    const ok = await confirm({
      title: t('studio.sprintPanel.deleteTheSprintName', { name: sprint.name }),
      body: t('studio.sprintPanel.itsPiecesStayIn'),
      confirmLabel: t('studio.sprintPanel.deleteSprint'),
      destructive: true,
    })
    if (!ok) return
    const done = await write.run(async () => {
      await api.removeSprint(ws, sprint.id)
      return true
    })
    if (done) onClose()
  }
  usePanelEscape(onClose, { onSubmit: () => void save() })

  return (
    <aside
      className="panel card-panel studio-panel"
      aria-label={
        sprint ? t('studio.sprintPanel.sprintName', { name: sprint.name }) : t('studio.sprintPanel.newSprint')
      }
    >
      <div className="panel-h">
        <span className="mono muted">
          {sprint ? t('studio.sprintPanel.editSprint') : t('studio.sprintPanel.newSprint')}
        </span>
        <span className="grow" />
        <IconButton small label={t('common.closeEsc')} onClick={onClose}>
          <IconCross size={14} sw={1.5} />
        </IconButton>
      </div>
      <form
        className="panel-body col g16"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <Field label={t('common.name')}>
          <TextInput
            autoFocus={focusOnOpen}
            value={value.name}
            onChange={(e) => set({ name: e.target.value })}
            placeholder={t('studio.sprintPanel.n10kFollowers')}
            dir="auto"
          />
        </Field>
        <div className="row g12 wrap studio-fields">
          <div className="field">
            <span className="flabel">{t('studio.sprintPanel.starts')}</span>
            <DatePicker
              ariaLabel={t('studio.sprintPanel.starts')}
              value={value.starts}
              onChange={(v) => v && set({ starts: v.slice(0, 10) })}
            />
          </div>
          <div className="field">
            <span className="flabel">{t('studio.sprintPanel.ends')}</span>
            <DatePicker
              ariaLabel={t('studio.sprintPanel.ends')}
              value={value.ends}
              onChange={(v) => v && set({ ends: v.slice(0, 10) })}
              invalid={value.ends < value.starts}
            />
          </div>
        </div>
        <Field label={t('studio.sprintPanel.goal')} help={t('studio.sprintPanel.whatThisSprintIs')}>
          <TextArea
            autoGrow={5}
            value={value.goal ?? ''}
            onChange={(e) => set({ goal: e.target.value })}
            placeholder={t('studio.sprintPanel.n10000FollowersOn')}
            dir="auto"
          />
        </Field>
        <div className="row g12 wrap studio-fields">
          <Field
            label={t('studio.sprintPanel.targetNumber')}
            help={t('studio.sprintPanel.optionalYouTypeThe')}
            style={{ flex: '1 1 140px' }}
          >
            <TextInput
              inputMode="numeric"
              value={value.target ?? ''}
              onChange={(e) => {
                const n = Number(e.target.value)
                set({ target: e.target.value.trim() && Number.isInteger(n) && n > 0 ? n : null })
              }}
              placeholder="10000"
            />
          </Field>
          <Field label={t('studio.sprintPanel.counting')} style={{ flex: '1 1 140px' }}>
            <TextInput
              value={value.targetLabel ?? ''}
              onChange={(e) => set({ targetLabel: e.target.value })}
              placeholder={t('studio.sprintPanel.followers')}
            />
          </Field>
        </div>
        <span className="row g8">
          {sprint && (
            <Button variant="destroy" onClick={() => void remove()}>
              {t('common.delete')}
            </Button>
          )}
          <span className="grow" />
          <Button type="submit" variant="primary" busy={write.busy} disabled={!valid}>
            {sprint ? t('common.save') : t('studio.sprintPanel.createSprint')}
          </Button>
        </span>
      </form>
    </aside>
  )
}
