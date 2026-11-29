import { base64ToInt16, rms, toFloat32 } from '../helpers/pcm'

export type VoicePlayer = {
  /** Queues a chunk of reply `id`; chunks of a reply that was cut are dropped. */
  play(id: string, pcm: string, rate: number): void
  /** Stops at once (the user cut in) and drops the rest of the reply that was playing. */
  cut(): void
  /** Whether the voice is coming out of the speakers right now. */
  playing(): boolean
  /** How loud the voice coming out right now is (RMS, fraction of full scale); 0 when quiet. */
  level(): number
  close(): void
}

/** Plays the call's voice: chunks are scheduled back to back, so there are no gaps between them. */
export function createVoicePlayer(): VoicePlayer {
  const ctx = new AudioContext()
  let nextAt = 0
  let current: string | null = null
  let cutId: string | null = null
  const sources = new Set<AudioBufferSourceNode>()
  // When each queued chunk plays and how loud it is, for level().
  let spans: Array<{ from: number; to: number; level: number }> = []

  return {
    play(id, pcm, rate) {
      if (id === cutId) return
      current = id
      const pcm16 = base64ToInt16(pcm)
      const samples = toFloat32(pcm16)
      if (!samples.length) return
      const buffer = ctx.createBuffer(1, samples.length, rate)
      buffer.copyToChannel(samples, 0)
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.connect(ctx.destination)
      const at = Math.max(ctx.currentTime, nextAt)
      src.start(at)
      nextAt = at + buffer.duration
      spans = [...spans.filter((s) => s.to > ctx.currentTime), { from: at, to: nextAt, level: rms(pcm16) }]
      sources.add(src)
      src.addEventListener('ended', () => sources.delete(src))
    },
    cut() {
      cutId = current
      for (const s of sources) s.stop()
      sources.clear()
      spans = []
      nextAt = 0
    },
    playing: () => sources.size > 0,
    level: () => spans.find((s) => s.from <= ctx.currentTime && ctx.currentTime < s.to)?.level ?? 0,
    close() {
      for (const s of sources) s.stop()
      sources.clear()
      void ctx.close()
    },
  }
}
