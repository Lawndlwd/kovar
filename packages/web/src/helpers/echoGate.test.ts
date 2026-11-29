import { describe, expect, it } from 'vitest'

import { createEchoGate, ECHO_GATE } from './echoGate'

/** One 80 ms mic frame of a steady tone at `level` (fraction of full scale, as its RMS). */
const frame = (level: number) => new Int16Array(1280).fill(Math.round(level * 0x8000)).buffer

/** Feeds `n` frames at `level`, 80 ms apart from `t0`; what the gate sent and whether it cut. */
function feed(
  gate: ReturnType<typeof createEchoGate>,
  n: number,
  level: number,
  o: { playing: boolean; out: number; t0: number },
) {
  let sent = 0
  let cut = false
  for (let i = 0; i < n; i++) {
    const g = gate.frame(frame(level), { playing: o.playing, out: o.out, now: o.t0 + i * 80 })
    sent += g.send.length
    cut ||= g.cut
  }
  return { sent, cut }
}

describe('echoGate', () => {
  it('passes the mic straight through while kovar is quiet', () => {
    expect(feed(createEchoGate(), 5, 0.02, { playing: false, out: 0, t0: 0 })).toEqual({ sent: 5, cut: false })
  })

  it('keeps kovar’s own echo out of the call while it talks, however long', () => {
    // Its voice plays at 0.2; the mic hears it back at 0.08: louder than the old 0.04 cut-in, yet echo.
    expect(feed(createEchoGate(), 40, 0.08, { playing: true, out: 0.2, t0: 0 })).toEqual({ sent: 0, cut: false })
  })

  it('cuts kovar off when they talk over it, and sends the start of what they said', () => {
    const r = feed(createEchoGate(), 3, 0.3, { playing: true, out: 0.2, t0: 0 })
    expect(r.cut).toBe(true)
    expect(r.sent).toBe(3)
  })

  it('holds the mic back for the room’s tail after kovar stops, then lets it through again', () => {
    const gate = createEchoGate()
    feed(gate, 2, 0.05, { playing: true, out: 0.2, t0: 0 })
    expect(feed(gate, 1, 0.05, { playing: false, out: 0, t0: 80 + ECHO_GATE.tailMs / 2 }).sent).toBe(0)
    expect(feed(gate, 1, 0.05, { playing: false, out: 0, t0: 80 + ECHO_GATE.tailMs }).sent).toBe(1)
  })
})
