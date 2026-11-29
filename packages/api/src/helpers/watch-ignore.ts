const ALWAYS = ['.git', 'node_modules', '.turbo', 'dist']

const escape = (name: string) => name.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Anything inside a hidden folder (`.venv`, `.cache`…), except kovar's own `.kovar` and `.opencode`. */
const IN_HIDDEN = /(^|[/\\])\.(?!(?:kovar|opencode)[/\\])[^/\\]+[/\\]/

/**
 * What the live file watcher skips, given a path relative to the workspace: the fixed build
 * folders and the comma-separated names in `KOVAR_WATCH_IGNORE` (e.g. a huge media folder),
 * wherever they sit, and the inside of hidden folders (tool caches, virtualenvs can hold
 * hundreds of thousands of files; the app shows none of them).
 */
export function watchIgnored(extra = ''): (p: string) => boolean {
  const names = [
    ...ALWAYS,
    ...extra
      .split(',')
      .map((n) => n.trim())
      .filter((n) => n && !/[/\\]/.test(n)),
  ]
  const re = new RegExp(`(^|[/\\\\])(${names.map(escape).join('|')})([/\\\\]|$)`)
  return (p) => re.test(p) || IN_HIDDEN.test(p)
}
