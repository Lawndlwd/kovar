import { useState } from 'react'

import { api } from '../api'
import { Button } from '../components/Button'
import { Field } from '../components/Field'
import { TextInput } from '../components/TextInput'
import { useStudioWrite } from '../hooks/useStudioWrite'
import { t } from '../i18n/t'

/** The studio's name. */
export function StudioNameForm({ ws, name }: { ws: string; name: string }) {
  const [value, setValue] = useState(name)
  const write = useStudioWrite(ws)
  return (
    <form
      className="row g8 wrap studio-box"
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim())
          void write.run(async () => {
            await api.renameStudio(ws, value.trim())
            return true
          })
      }}
    >
      <Field label={t('studio.studioNameForm.studioName')} style={{ flex: '1 1 260px' }}>
        <TextInput value={value} onChange={(e) => setValue(e.target.value)} dir="auto" />
      </Field>
      <Button type="submit" className="self-end" busy={write.busy} disabled={!value.trim() || value.trim() === name}>
        {t('studio.studioNameForm.rename')}
      </Button>
    </form>
  )
}
