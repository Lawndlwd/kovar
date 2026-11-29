import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { Select } from '../components/Select'
import { TextInput } from '../components/TextInput'
import { checkpointLabel, CHECKPOINTS } from '../helpers/studioStats'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'

const count = (v: string) => (v.trim() === '' ? undefined : Number(v))
const valid = (v: string) => v.trim() === '' || (Number.isInteger(Number(v)) && Number(v) >= 0)

/** Numbers typed by hand for one post at a checkpoint: they are kept over numbers an agent reads. */
export function PostNumbersForm({ ws, pieceId, postId }: { ws: string; pieceId: string; postId: string }) {
  const write = useStudioWrite(ws)
  const [hours, setHours] = useState('24')
  const [views, setViews] = useState('')
  const [likes, setLikes] = useState('')
  const [follows, setFollows] = useState('')
  const all = [views, likes, follows]
  const ok = all.every(valid) && all.some((v) => v.trim() !== '')
  return (
    <form
      className="row g6 wrap studio-numbers-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!ok) return
        const body = {
          hours: Number(hours),
          ...(count(views) === undefined ? {} : { views: count(views) }),
          ...(count(likes) === undefined ? {} : { likes: count(likes) }),
          ...(count(follows) === undefined ? {} : { follows: count(follows) }),
        }
        void write
          .run(() => api.addNumbers(ws, pieceId, postId, body))
          .then((done) => {
            if (done) {
              setViews('')
              setLikes('')
              setFollows('')
            }
            return done
          })
      }}
    >
      <Select
        compact
        ariaLabel={t('studio.postNumbersForm.after')}
        value={hours}
        onChange={setHours}
        options={CHECKPOINTS.map((h) => ({
          value: String(h),
          label: checkpointLabel(h),
        }))}
      />
      {(
        [
          [t('studio.postNumbersForm.views'), views, setViews],
          [t('studio.postNumbersForm.likes'), likes, setLikes],
          [t('studio.postNumbersForm.follows'), follows, setFollows],
        ] as const
      ).map(([label, value, set]) => (
        <TextInput
          key={label}
          compact
          inputMode="numeric"
          aria-label={label}
          placeholder={label}
          value={value}
          invalid={!valid(value)}
          onChange={(e) => set(e.target.value)}
          style={{ width: 88 }}
        />
      ))}
      <Button size="sm" type="submit" busy={write.busy} disabled={!ok}>
        {t('common.save')}
      </Button>
    </form>
  )
}
