import { rms } from './pcm'

/**
 * Keeps kovar's own voice out of the call. A browser's echo cancellation doesn't reliably cover sound
 * played through Web Audio, so while kovar talks the mic hears it too: streamed to Gemini, that echo
 * reads as them cutting in, and the reply stops mid-sentence. So while kovar talks (and a moment
 * after, for the room's tail) the mic is held back, not sent. Cutting in is decided here: their voice
 * held louder than both the floor and the echo of what is playing. Then the reply is cut and the held
 * audio goes out first, so Gemini hears the start of what they said.
 */

/** Mic frame length, ms (helpers/pcm FRAME_SAMPLES at 16 kHz). */
const FRAME_MS = 80

export type EchoGateOptions = {
  /** Quietest cut-in, as a fraction of full scale. */
  floor: number
  /** How loud the echo of kovar's voice can be at the mic, as a share of what is playing. */
  echoRatio: number
  /** How long they must be louder than that to cut in, ms. */
  holdMs: number
  /** How long after kovar stops the mic is still held back, ms. */
  tailMs: number
  /** How much held audio goes out on a cut-in, ms. */
  keepMs: number
}

export const ECHO_GATE: EchoGateOptions = { floor: 0.04, echoRatio: 0.5, holdMs: 200, tailMs: 250, keepMs: 480 }

/** What to do with one mic frame: the frames to send now, and whether kovar was cut off. */
export type GateResult = { send: ArrayBuffer[]; cut: boolean }

export function createEchoGate(o: EchoGateOptions = ECHO_GATE) {
  let loudMs = 0
  let held: ArrayBuffer[] = []
  let lastPlaying = Number.NEGATIVE_INFINITY

  return {
    /** One frame of mic PCM; `playing`: kovar's voice is coming out now, `out` how loud it is (RMS). */
    frame(pcm: ArrayBuffer, { playing, out, now }: { playing: boolean; out: number; now: number }): GateResult {
      if (playing) lastPlaying = now
      if (!playing && now - lastPlaying >= o.tailMs) {
        loudMs = 0
        held = []
        return { send: [pcm], cut: false }
      }
      const bar = Math.max(o.floor, out * o.echoRatio)
      loudMs = rms(new Int16Array(pcm)) > bar ? loudMs + FRAME_MS : 0
      held.push(pcm)
      if (held.length > Math.ceil(o.keepMs / FRAME_MS)) held.shift()
      if (!playing || loudMs < o.holdMs) return { send: [], cut: false }
      const send = held
      held = []
      loudMs = 0
      lastPlaying = Number.NEGATIVE_INFINITY
      return { send, cut: true }
    },
  }
}
