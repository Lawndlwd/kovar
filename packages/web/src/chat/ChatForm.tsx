import type { FormInfo } from '@opencode/client'
import { useState } from 'react'

import { Button } from '../components/Button'
import { Checkbox } from '../components/Checkbox'
import { Field } from '../components/Field'
import { Select } from '../components/Select'
import { TextInput } from '../components/TextInput'
import { Toggle } from '../components/Toggle'
import { fieldShown, formAnswer, formDefaults, type FormValues, missingRequired } from '../helpers/chatForm'
import { t } from '../i18n/t'

/** A form the AI asks to be filled in, drawn with kovar's own controls. */
export function ChatForm({
  form,
  onSubmit,
  onCancel,
}: {
  form: FormInfo
  onSubmit: (answer: FormValues) => void
  onCancel: () => void
}) {
  const [values, setValues] = useState<FormValues>(() => formDefaults(form.fields))
  const set = (key: string, v: FormValues[string]) => setValues((s) => ({ ...s, [key]: v }))
  const missing = missingRequired(form.fields, values)
  return (
    <section className="chat-ask col g12" aria-label={form.title}>
      <b className="small" dir="auto">
        {form.title}
      </b>
      {form.fields.map((f) => {
        if (!fieldShown(f, values)) return null
        const label = f.title ?? f.key
        const help = f.description
        const v = values[f.key]
        if (f.type === 'external')
          return (
            <a key={f.key} className="link" href={f.url} target="_blank" rel="noreferrer">
              {label}
            </a>
          )
        if (f.type === 'boolean')
          return <Toggle key={f.key} label={label} checked={v === true} onChange={(on) => set(f.key, on)} />
        if (f.type === 'multiselect') {
          const picked = Array.isArray(v) ? v : []
          return (
            <Field key={f.key} label={label} help={help}>
              <span className="col g6">
                {f.options.map((o) => (
                  <Checkbox
                    key={o.value}
                    label={o.label}
                    checked={picked.includes(o.value)}
                    onChange={(on) => set(f.key, on ? [...picked, o.value] : picked.filter((x) => x !== o.value))}
                  />
                ))}
              </span>
            </Field>
          )
        }
        if (f.type === 'string' && f.options?.length)
          return (
            <Field key={f.key} label={label} help={help}>
              <Select
                value={typeof v === 'string' && v ? v : undefined}
                options={f.options.map((o) => ({ value: o.value, label: o.label, hint: o.description }))}
                placeholder={t('chat.chatForm.choose')}
                onChange={(x) => set(f.key, x)}
              />
            </Field>
          )
        const numeric = f.type === 'number' || f.type === 'integer'
        return (
          <Field key={f.key} label={label} help={help}>
            <TextInput
              dir="auto"
              inputMode={numeric ? 'decimal' : undefined}
              placeholder={f.type === 'string' ? f.placeholder : undefined}
              value={typeof v === 'string' || typeof v === 'number' ? String(v) : ''}
              onChange={(e) => {
                const raw = e.target.value
                set(f.key, numeric && raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) : raw)
              }}
            />
          </Field>
        )
      })}
      <span className="row g8">
        <Button size="sm" disabled={missing.length > 0} onClick={() => onSubmit(formAnswer(form.fields, values))}>
          {t('chat.chatForm.send')}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          {t('chat.chatForm.skip')}
        </Button>
      </span>
    </section>
  )
}
