// Raw audio for the voice call: the mic goes to the server as 16 kHz 16-bit mono PCM, the voice
// comes back as base64 PCM (24 kHz). Pure functions, used by the mic worklet and the player.

/** The rate the server takes the mic at. */
export const MIC_RATE = 16000
/** One mic frame: 80 ms at 16 kHz (the HAL guide sends about every 80 ms). */
export const FRAME_SAMPLES = 1280

/**
 * Resamples mono float audio from `from` Hz to `to` Hz by averaging the source samples each output
 * sample covers (a box filter: enough for speech, and no aliasing hiss from plain decimation).
 */
export function resample(input: Float32Array, from: number, to: number): Float32Array<ArrayBuffer> {
  if (from === to) return input.slice()
  const ratio = from / to
  const out = new Float32Array(Math.floor(input.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const start = Math.floor(i * ratio)
    const end = Math.min(input.length, Math.floor((i + 1) * ratio))
    let sum = 0
    for (let j = start; j < end; j++) sum += input[j] ?? 0
    out[i] = end > start ? sum / (end - start) : (input[start] ?? 0)
  }
  return out
}

/** Float samples (−1…1) as 16-bit PCM, clipped. */
export function toInt16(input: Float32Array): Int16Array<ArrayBuffer> {
  const out = new Int16Array(input.length)
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i] ?? 0))
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff
  }
  return out
}

/** 16-bit PCM as float samples (−1…1), for the player. */
export function toFloat32(input: Int16Array): Float32Array<ArrayBuffer> {
  const out = new Float32Array(input.length)
  for (let i = 0; i < input.length; i++) out[i] = (input[i] ?? 0) / 0x8000
  return out
}

/** Loudness of a frame, as a fraction of full scale (root mean square). */
export function rms(input: Int16Array): number {
  if (!input.length) return 0
  let sum = 0
  for (const v of input) sum += (v / 0x8000) ** 2
  return Math.sqrt(sum / input.length)
}

/** Base64 PCM (little-endian 16-bit) as samples. */
export function base64ToInt16(b64: string): Int16Array<ArrayBuffer> {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2))
}
