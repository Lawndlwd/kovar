import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'

import { createEchoGate } from '../helpers/echoGate'
import { wsUrl } from '../helpers/urls'
import { t } from '../i18n/t'
import { useShell } from '../shell/ShellContext'
import type { VoiceView } from '../types/voice'
import { IDLE_VIEW, parseServerEvent, voiceReduce } from '../voice/helpers'
import { startMic } from '../voice/micInput'
import { createVoicePlayer, type VoicePlayer } from '../voice/voicePlayer'

type Live = { socket: WebSocket; player: VoicePlayer; stopMic: (() => void) | null }

/** Closes the mic, the player and the socket of the call in `ref`, if one is open. */
function hangUpLive(ref: { current: Live | null }) {
  const l = ref.current
  if (!l) return
  ref.current = null
  l.stopMic?.()
  l.player.close()
  if (l.socket.readyState === WebSocket.OPEN) l.socket.send(JSON.stringify({ type: 'hangup' }))
  l.socket.close()
}

/**
 * One voice call with kovar in workspace `ws`: the browser's mic and speakers on one side, kovar's
 * voice socket (api voice/) on the other. The call follows the page they're on, and opens the
 * pages kovar asks for.
 */
export function useVoiceCall(ws: string) {
  const [view, setView] = useState<VoiceView>(IDLE_VIEW)
  const live = useRef<Live | null>(null)
  const shell = useShell()
  const { pathname } = useLocation()

  const close = () => hangUpLive(live)

  const hangUp = () => {
    close()
    setView((v) => ({ ...v, status: 'closed', tools: [] }))
  }

  const start = () => {
    close()
    setView({ ...IDLE_VIEW, status: 'opening' })
    // Made here, in the click, so the browser lets it play sound.
    const player = createVoicePlayer()
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const socket = new WebSocket(
      `${proto}://${window.location.host}/kovar/api/ws/${encodeURIComponent(ws)}/voice?page=${encodeURIComponent(pathname)}`,
    )
    socket.binaryType = 'arraybuffer'
    const l: Live = { socket, player, stopMic: null }
    live.current = l
    // kovar's own voice stays out of the mic (helpers/echoGate): it was cutting itself off mid-sentence.
    const gate = createEchoGate()

    let micAsked = false
    // The mic opens once the call is really up: a call refused (no key, no quota) never asks for it.
    const openMic = () => {
      if (micAsked) return
      micAsked = true
      void (async () => {
        try {
          const stop = await startMic((frame) => {
            // Cutting in locally: the voice stops as soon as they talk over it, before Gemini says so.
            const g = gate.frame(frame, { playing: player.playing(), out: player.level(), now: performance.now() })
            if (g.cut) player.cut()
            if (socket.readyState === WebSocket.OPEN) for (const f of g.send) socket.send(f)
          })
          if (live.current === l) l.stopMic = stop
          else stop()
        } catch {
          setView((v) => ({
            ...v,
            status: 'closed',
            error: t('hooks.useVoiceCall.kovarCanTUse'),
          }))
          if (live.current === l) close()
        }
      })()
    }
    socket.addEventListener('message', (m: MessageEvent<unknown>) => {
      if (typeof m.data !== 'string') return
      const e = parseServerEvent(m.data)
      if (!e) return
      if (e.type === 'audio') player.play(e.id, e.pcm, e.rate)
      else if (e.type === 'interrupted') player.cut()
      else if (e.type === 'open') shell.open(wsUrl(ws, e.path))
      else if (e.type === 'state' && e.state === 'listening') openMic()
      setView((v) => voiceReduce(v, e))
    })
    socket.addEventListener('close', () => {
      // Still the live call: they didn't hang up, so the socket closed under it (refused, or cut).
      const dropped = live.current === l
      if (dropped) close()
      // A call that ends on its own says so first ('closed', 'ended' or an error); without that, say it
      // was cut off, or the panel would vanish with no reason.
      setView((v) =>
        v.status === 'closed'
          ? v
          : { ...v, status: 'closed', tools: [], ...(dropped ? { error: t('hooks.useVoiceCall.callDropped') } : {}) },
      )
    })
  }

  // The call follows the page they're on: kovar is told where they are (the socket is the outside system).
  useEffect(() => {
    const s = live.current?.socket
    if (s?.readyState === WebSocket.OPEN) s.send(JSON.stringify({ type: 'page', path: pathname }))
  }, [pathname])

  // Leaving the app hangs up (another workspace mounts its own call: VoiceCall is keyed by it).
  useEffect(() => () => hangUpLive(live), [])

  /** Puts the panel away after a call ended. */
  const dismiss = () => {
    close()
    setView(IDLE_VIEW)
  }

  const active = view.status !== 'off' && view.status !== 'closed'
  const toggle = () => (active ? hangUp() : start())
  return { view, active, start, hangUp, dismiss, toggle }
}
