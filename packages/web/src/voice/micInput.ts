// oxlint-disable-next-line import/default -- Vite's `?worker&url` import gives a default URL the linter can't resolve
import workletUrl from './mic.worklet.ts?worker&url'

/**
 * Opens the mic with echo cancellation on (or the call hears its own voice as the user's) and hands
 * every 80 ms frame of 16 kHz PCM to `onFrame`. Resolves to a function that closes it.
 */
export async function startMic(onFrame: (pcm: ArrayBuffer) => void): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  })
  const ctx = new AudioContext()
  try {
    await ctx.audioWorklet.addModule(workletUrl)
  } catch (err) {
    for (const t of stream.getTracks()) t.stop()
    void ctx.close()
    throw err
  }
  const source = ctx.createMediaStreamSource(stream)
  const node = new AudioWorkletNode(ctx, 'kovar-mic')
  node.port.addEventListener('message', (e: MessageEvent<ArrayBuffer>) => onFrame(e.data))
  node.port.start()
  // A worklet only runs while something pulls on it: a silent gain into the speakers.
  const mute = ctx.createGain()
  mute.gain.value = 0
  source.connect(node).connect(mute).connect(ctx.destination)
  return () => {
    node.port.close()
    source.disconnect()
    node.disconnect()
    for (const t of stream.getTracks()) t.stop()
    void ctx.close()
  }
}
