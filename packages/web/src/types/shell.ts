export type DockMode = 'rail' | 'split' | 'full'
export type Theme = 'system' | 'light' | 'dark'

export type Shell = {
  ws: string
  dock: DockMode
  /** ⌘J: rail ⇄ split (full screen under 1024px, where split isn't offered). */
  toggleDock: () => void
  /** ⌘⇧J: full-screen chat, or back to where you were. */
  toggleFull: () => void
  openPalette: () => void
  /** Open a workspace URL in a split pane beside the main view (max 2 extra panes). */
  openBeside: (path: string) => void
  /** Open a workspace URL in the selected side (the main view when not split). */
  open: (path: string) => void
  /** Address shown by the selected side — what the sidebar highlights. */
  activePath: string
  /** Every side's current address (main first), when split. */
  sides: Array<{ id: string; path: string }>
  /**
   * Split only: open `path` in the first side other than `fromId` (replacing what it shows).
   * Returns false when not split, so the caller can open it in place instead.
   */
  openInOther: (fromId: string, path: string) => boolean
  /** Show an AI session in the chat beside the page (split), e.g. a job running (full screen when narrow). */
  openSession: (sessionId: string) => void
  theme: Theme
  setTheme: (t: Theme) => void
}

/** A split pane beside the main view: its id (stable while it stays open) and the address it shows. */
export type Pane = {
  id: string
  path: string
}

export type ViewContext = {
  kind: 'studio' | 'jobs' | 'opencode' | 'memory' | 'settings'
  label: string
}
