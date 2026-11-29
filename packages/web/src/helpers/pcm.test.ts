import { describe, expect, it } from 'vitest'

import { base64ToInt16, resample, rms, toFloat32, toInt16 } from './pcm'

describe('pcm', () => {
  it('resamples 48 kHz to 16 kHz by averaging each group of three', () => {
    const out = resample(new Float32Array([0.3, 0.6, 0.9, -0.3, -0.6, -0.9]), 48000, 16000)
    expect([...out].map((v) => Number(v.toFixed(3)))).toEqual([0.6, -0.6])
  })

  it('converts to 16-bit and back, clipping what is too loud', () => {
    expect([...toInt16(new Float32Array([0, 1, -1, 2]))]).toEqual([0, 32767, -32768, 32767])
    expect(toFloat32(new Int16Array([-32768, 0]))[0]).toBe(-1)
  })

  it('measures loudness', () => {
    expect(rms(new Int16Array([0, 0]))).toBe(0)
    expect(rms(new Int16Array([-32768, -32768]))).toBe(1)
  })

  it('reads base64 little-endian PCM', () => {
    // 0x0100 = 256, 0xffff = -1
    expect([...base64ToInt16(btoa(String.fromCharCode(0, 1, 255, 255)))]).toEqual([256, -1])
  })
})
