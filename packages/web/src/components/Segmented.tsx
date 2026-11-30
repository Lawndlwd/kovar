import type { ReactNode } from 'react'

/**
 * Segmented choices. `pills` (range pickers), `joined`: one bordered strip with the chosen one filled
 * (a view switch), `tabs`: plain tabs, the chosen one tinted (saved views).
 */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  variant = 'pills',
}: {
  value: T
  options: Array<{ value: T; label: ReactNode }>
  onChange: (v: T) => void
  label: string
  variant?: 'pills' | 'joined' | 'tabs'
}) {
  // A choice never breaks its own words (.pill is nowrap); short on room, the pills wrap whole.
  const box = variant === 'joined' ? 'seg-joined' : variant === 'tabs' ? 'seg-tabs' : 'row g6 wrap'
  return (
    <div className={box} role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          className={`pill${o.value === value ? ' on' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
