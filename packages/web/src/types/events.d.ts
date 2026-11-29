// kovar's own window events, so `useEventListener` and `addEventListener` know them.
interface WindowEventMap {
  /** A preference changed in this tab (shell/prefs.ts). */
  'kovar:prefs': Event
}
