import type { FormField } from '@opencode/client'

/** A form's answer as it is filled in. */
export type FormValues = Record<string, string | number | boolean | string[]>

/** Numbers the server writes as words (an open range) don't start an input. */
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Each field's starting value: its default, else empty. */
export function formDefaults(fields: readonly FormField[]): FormValues {
  const out: FormValues = {}
  for (const f of fields) {
    if (f.type === 'external') continue
    if (f.type === 'boolean') out[f.key] = f.default ?? false
    else if (f.type === 'multiselect') out[f.key] = f.default ?? []
    else if (f.type === 'string') out[f.key] = f.default ?? ''
    else if (finite(f.default)) out[f.key] = f.default
  }
  return out
}

/** Whether a field shows, given what is filled in: hidden ones never; `when` rules must all hold. */
export function fieldShown(field: FormField, values: FormValues): boolean {
  if ('hidden' in field && field.hidden) return false
  const rules = 'when' in field ? (field.when ?? []) : []
  return rules.every((w) => (w.op === 'eq' ? values[w.key] === w.value : values[w.key] !== w.value))
}

/** The shown, required fields still empty. */
export function missingRequired(fields: readonly FormField[], values: FormValues): string[] {
  return fields
    .filter((f) => f.type !== 'external' && 'required' in f && f.required && fieldShown(f, values))
    .filter((f) => {
      const v = values[f.key]
      return v === undefined || v === '' || (Array.isArray(v) && v.length === 0)
    })
    .map((f) => f.key)
}

/** The answer to send: shown fields only. */
export function formAnswer(fields: readonly FormField[], values: FormValues): FormValues {
  const out: FormValues = {}
  for (const f of fields) {
    const v = values[f.key]
    if (f.type !== 'external' && fieldShown(f, values) && v !== undefined) out[f.key] = v
  }
  return out
}
