import { describe, expect, it, vi } from 'vitest'

import { loadChunk } from './chunks'

function env(now = 100_000) {
  const store = new Map<string, string>()
  return {
    storage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    reload: vi.fn<() => void>(),
    now: () => now,
  }
}

describe('loadChunk', () => {
  it('returns the module when it loads', async () => {
    expect(await loadChunk(async () => 'ok', env())).toBe('ok')
  })

  it('reloads the page once when a chunk is missing', () => {
    const e = env()
    void loadChunk(() => Promise.reject(new Error('Failed to fetch dynamically imported module')), e)
    return vi.waitFor(() => expect(e.reload).toHaveBeenCalledOnce())
  })

  it('shows the error when it is still missing right after a reload', async () => {
    const e = env()
    e.storage.setItem('kovar:chunk-reload', String(100_000 - 5_000))
    await expect(loadChunk(() => Promise.reject(new Error('gone')), e)).rejects.toThrow('gone')
    expect(e.reload).not.toHaveBeenCalled()
  })
})
