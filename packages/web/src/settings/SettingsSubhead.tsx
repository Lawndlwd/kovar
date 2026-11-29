/** A heading inside a settings section, above the part it names. */
export function SettingsSubhead({ title, lede }: { title: string; lede?: string }) {
  return (
    <div className="set-head">
      <h2 className="set-h2">{title}</h2>
      {lede && <span className="set-lede">{lede}</span>}
    </div>
  )
}
