import { IconSearch } from '../icons'

/** Looks like a search field and opens search (⌘K) when clicked: the top bar's and the page bar's search. */
export function SearchTrigger({
  placeholder,
  onOpen,
  className = '',
}: {
  placeholder: string
  onOpen: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      className={`pagebar-search ${className}`}
      aria-label={placeholder}
      data-tour="palette"
      onClick={onOpen}
    >
      <IconSearch />
      <span className="grow trunc">{placeholder}</span>
      <span className="kbd">⌘K</span>
    </button>
  )
}
