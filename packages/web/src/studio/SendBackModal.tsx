import { useState } from 'react'

import { Button } from '../components/Button'
import { Checkbox } from '../components/Checkbox'
import { ChoiceCards } from '../components/ChoiceCards'
import { Field } from '../components/Field'
import { Modal } from '../components/Modal'
import { TextArea } from '../components/TextArea'
import { timecode } from '../helpers/format'
import { backTargets } from '../helpers/studio'
import { t, language } from '../i18n/t'
import type { PieceEvent, PieceSummary, Stage } from '../types/studio'

/** What going back to a stage means, in a line. */
function targetLine(s: Stage, here: Stage, usual: Stage): string {
  if (s.id === usual.id)
    return s.id === here.id ? t('studio.sendBackModal.newVersion') : t('studio.sendBackModal.fixedAgain')
  return s.kind === 'idea'
    ? t('studio.sendBackModal.startOver')
    : t('studio.sendBackModal.changeFirst', { stage: s.name.toLowerCase() })
}

/**
 * Send a piece back from a review: which stage it goes back to, what to change (required), and
 * optionally your comments on the video, added to the note. A decision that needs your words: a modal.
 */
export function SendBackModal({
  piece,
  here,
  stages,
  myVideoComments,
  busy,
  onSend,
  onClose,
}: {
  piece: PieceSummary
  here: Stage
  stages: Stage[]
  myVideoComments: PieceEvent[]
  busy: boolean
  onSend: (note: string, stageId: string) => void
  onClose: () => void
}) {
  // As the design offers it: where it usually goes back to, and the stage before that.
  const usual = stages.find((s) => s.id === here.backTo) ?? here
  const before = backTargets(stages, usual)
    .filter((s) => s.id !== usual.id)
    .toSorted((a, b) => b.position - a.position)[0]
  const targets = before ? [usual, before] : [usual]
  const [to, setTo] = useState(usual.id)
  const [note, setNote] = useState('')
  const [withComments, setWithComments] = useState(true)
  const stamps = myVideoComments.map((c) => timecode(c.videoAt ?? 0))
  const send = () => {
    if (!note.trim()) return
    const extra =
      withComments && myVideoComments.length
        ? `\n\n${myVideoComments.map((c) => `${timecode(c.videoAt ?? 0)} · ${c.text}`).join('\n')}`
        : ''
    onSend(`${note.trim()}${extra}`, to)
  }
  return (
    <Modal
      kicker={`${here.name.toLocaleUpperCase(language)} · ${piece.key}${piece.numberLabel ? ` · ${piece.numberLabel}` : ` · ${piece.title.toLocaleUpperCase(language)}`}`}
      title={t('studio.sendBackModal.sendItBack')}
      onClose={onClose}
      onSubmit={send}
      actions={
        <>
          <Button onClick={onClose}>{t('studio.sendBackModal.cancel')}</Button>
          <Button type="submit" variant="destroy" busy={busy} disabled={!note.trim()}>
            {t('studio.sendBackModal.sendBack')}
          </Button>
        </>
      }
    >
      {targets.length > 1 && (
        <ChoiceCards
          label={t('studio.sendBackModal.backTo')}
          value={to}
          onChange={setTo}
          options={targets.map((s) => ({ value: s.id, name: s.name, desc: targetLine(s, here, usual) }))}
        />
      )}
      <Field label={t('studio.sendBackModal.whatToChangeRequired')}>
        <TextArea
          autoFocus
          rows={4}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              send()
            }
          }}
          dir="auto"
        />
      </Field>
      {myVideoComments.length > 0 && (
        <span className="row g8 small">
          <Checkbox
            label={t('studio.sendBackModal.includeMyCommentsOn')}
            checked={withComments}
            onChange={setWithComments}
          />
          {t('studio.sendBackModal.includeComments', { count: myVideoComments.length, times: stamps.join(', ') })}
        </span>
      )}
      <span className="modal-note">{t('studio.sendBackModal.thePieceShowsSent')}</span>
    </Modal>
  )
}
