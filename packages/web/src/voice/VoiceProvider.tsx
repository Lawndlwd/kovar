import { createContext, type ReactNode, useContext } from 'react'

import { escapeIsTaken } from '../helpers/dom'
import { useEventListener } from '../hooks/useEventListener'
import { useHotkeys } from '../hooks/useHotkeys'
import { useVoiceCall } from '../hooks/useVoiceCall'
import { VoiceBuddy } from './VoiceBuddy'

type Voice = ReturnType<typeof useVoiceCall>

const VoiceContext = createContext<Voice | null>(null)

/**
 * One voice call per workspace, shared by every mic in the app (the top bar's, the dashboard's), with
 * its character and its shortcuts (⌘⇧. to talk or hang up, Esc to hang up). Keyed by workspace in Layout: another workspace is another call.
 */
export function VoiceProvider({ ws, children }: { ws: string; children: ReactNode }) {
  const call = useVoiceCall(ws)
  useHotkeys((e) => {
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === '.') {
      e.preventDefault()
      call.toggle()
    }
  })
  // Esc hangs up while kovar is awake (or puts away what went wrong), before anything underneath — a
  // side panel, the full-screen chat — sees it. A menu or dialog on top still gets it first.
  useEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || escapeIsTaken()) return
      if (call.active) call.hangUp()
      else if (call.view.status === 'closed' && call.view.error) call.dismiss()
      else return
      e.preventDefault()
      e.stopPropagation()
    },
    { capture: true },
  )
  return (
    <VoiceContext.Provider value={call}>
      {children}
      {/* Always mounted: it watches the mouse before a call, so kovar pops up right beside it. */}
      <VoiceBuddy view={call.view} onHangUp={call.hangUp} onDismiss={call.dismiss} />
    </VoiceContext.Provider>
  )
}

export function useVoice(): Voice {
  const v = useContext(VoiceContext)
  if (!v) throw new Error('useVoice outside VoiceProvider')
  return v
}
