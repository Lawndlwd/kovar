/** Pick one of a few cards, each with a name and a line on what it means (e.g. where to send a piece back). */
export function ChoiceCards<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: Array<{ value: T; name: string; desc: string }>
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="choices">
      <span className="choices-l">{label}</span>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          aria-label={`${o.name}: ${o.desc}`}
          className={`choice${o.value === value ? ' on' : ''}`}
          onClick={() => onChange(o.value)}
        >
          <span className="choice-dot" aria-hidden="true" />
          <span className="choice-t">
            <b>{o.name}</b>
            <span>{o.desc}</span>
          </span>
        </button>
      ))}
    </div>
  )
}
