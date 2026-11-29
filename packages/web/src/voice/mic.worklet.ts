// The call's mic, inside the audio thread: gathers the device's audio, and for every 80 ms of it
// posts one frame of 16 kHz 16-bit PCM (the buffer is transferred, not copied). Whole 80 ms chunks are
// resampled at once, so nothing is lost between the audio thread's 128-sample blocks. Loaded with
// `?worker&url` so Vite bundles it with the helpers it imports.
import { FRAME_SAMPLES, MIC_RATE, resample, toInt16 } from '../helpers/pcm'

// The AudioWorkletGlobalScope, which the DOM lib doesn't describe.
declare const sampleRate: number
declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void

/** Device samples in one 80 ms frame. */
const CHUNK = Math.round((FRAME_SAMPLES * sampleRate) / MIC_RATE)

class MicProcessor extends AudioWorkletProcessor {
  private raw = new Float32Array(CHUNK)
  private filled = 0

  process(inputs: Float32Array[][]): boolean {
    const channel = inputs[0]?.[0]
    if (!channel) return true
    let at = 0
    while (at < channel.length) {
      const n = Math.min(CHUNK - this.filled, channel.length - at)
      this.raw.set(channel.subarray(at, at + n), this.filled)
      this.filled += n
      at += n
      if (this.filled === CHUNK) {
        const frame = toInt16(resample(this.raw, sampleRate, MIC_RATE))
        this.port.postMessage(frame.buffer, [frame.buffer])
        this.filled = 0
      }
    }
    return true
  }
}

registerProcessor('kovar-mic', MicProcessor)
