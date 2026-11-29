// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useInView } from './useInView'

/** A fake IntersectionObserver the test drives by hand. */
let observers: Array<{ cb: IntersectionObserverCallback; el: Element | null; off: boolean; margin: string }> = []
beforeEach(() => {
  observers = []
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private o: (typeof observers)[number]
      constructor(cb: IntersectionObserverCallback, opts?: IntersectionObserverInit) {
        this.o = { cb, el: null, off: false, margin: opts?.rootMargin ?? '' }
        observers.push(this.o)
      }
      observe(el: Element) {
        this.o.el = el
      }
      disconnect() {
        this.o.off = true
      }
    },
  )
})
afterEach(() => vi.unstubAllGlobals())

const show = (visible: boolean) =>
  act(() => {
    const o = observers.at(-1)
    if (!o?.el || o.off) return
    o.cb([{ isIntersecting: visible, target: o.el } as IntersectionObserverEntry], {} as IntersectionObserver)
  })

describe('useInView', () => {
  it('follows the element in and out of view, and calls onEnter each time it comes in', () => {
    const onEnter = vi.fn<() => void>()
    const { result } = renderHook(() => useInView<HTMLDivElement>({ onEnter, rootMargin: '400px' }))
    act(() => result.current[0](document.createElement('div')))
    expect(observers.at(-1)?.margin).toBe('400px')
    show(true)
    expect(result.current[1]).toBe(true)
    show(false)
    expect(result.current[1]).toBe(false)
    show(true)
    expect(onEnter).toHaveBeenCalledTimes(2)
  })

  it('once: stays in view after the first time and stops watching', () => {
    const { result } = renderHook(() => useInView<HTMLDivElement>({ once: true }))
    act(() => result.current[0](document.createElement('div')))
    show(true)
    expect(result.current[1]).toBe(true)
    expect(observers.at(-1)?.off).toBe(true)
  })
})
