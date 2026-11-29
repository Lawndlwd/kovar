import { isMap, isScalar, isSeq } from 'yaml'

import { DatePicker } from '../components/DatePicker'
import { TagInput } from '../components/TagInput'
import { TextInput } from '../components/TextInput'
import { Toggle } from '../components/Toggle'
import { t } from '../i18n/t'
import { DATE, DATE_KEYS, FUTURE_KEYS, LIST_KEYS, textOf } from './helpers'
import { PropertyList } from './PropertyList'

export function PropertyValue({
  name,
  node,
  onChange,
}: {
  name: string
  node: unknown
  onChange: (v: unknown) => void
}) {
  // A list of objects (a brief's to-dos…): readable, not tags, which would flatten it to text.
  if (isSeq(node) && node.items.some((i) => !isScalar(i))) {
    const items: unknown = node.toJSON()
    return <PropertyList items={Array.isArray(items) ? items : []} />
  }
  if (isSeq(node) || LIST_KEYS.has(name)) {
    const values = isSeq(node) ? node.items.map((i) => String(isScalar(i) ? i.value : i)) : []
    return (
      <TagInput
        ariaLabel={name}
        variant={name === 'context' ? 'tag' : 'label'}
        values={values}
        onChange={onChange}
        addLabel={name === 'context' ? t('files.propertyValue.fileOrFolder') : t('files.propertyValue.add')}
      />
    )
  }
  if (isMap(node))
    return (
      <span className="mono-s muted trunc" title={String(node)}>
        {node.items
          .map((p) => {
            const key = isScalar(p.key) ? textOf(p.key.value) : '…'
            const val = isScalar(p.value) ? textOf(p.value.value) : '…'
            return `${key}: ${val}`
          })
          .join(' · ')}
      </span>
    )
  const value = isScalar(node) ? node.value : node
  if (typeof value === 'boolean') return <Toggle label={name} checked={value} onChange={onChange} />
  const text = textOf(value)
  if (DATE_KEYS.has(name) || DATE.test(text))
    return (
      <DatePicker
        compact
        ariaLabel={name}
        withTime={name === 'runAt' || name === 'run_at'}
        optionalTime
        noPast={FUTURE_KEYS.has(name)}
        value={text || undefined}
        onChange={onChange}
      />
    )
  return (
    <TextInput
      compact
      mono={typeof value === 'number'}
      key={text}
      defaultValue={text}
      aria-label={name}
      onBlur={(e) => {
        const v = e.target.value
        if (v === text) return
        onChange(typeof value === 'number' && v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : v)
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  )
}
