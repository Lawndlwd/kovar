// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { VoiceView } from '../types/voice'
import { IDLE_VIEW } from './helpers'
import { VoiceProvider } from './VoiceProvider'

const call: { view: VoiceView; active: boolean } & Record<'start' | 'hangUp' | 'dismiss' | 'toggle', () => void> = {
  view: IDLE_VIEW,
  active: false,
  start: vi.fn<() => void>(),
  hangUp: vi.fn<() => void>(),
  dismiss: vi.fn<() => void>(),
  toggle: vi.fn<() => void>(),
}
vi.mock('../hooks/useVoiceCall', () => ({ useVoiceCall: () => call }))
// The character draws on a canvas and follows the mouse: not what these tests are about.
vi.mock('./VoiceBuddy', () => ({ VoiceBuddy: () => null }))

/** Presses Esc on the page; whether something underneath still saw it. */
const pressEsc = () => {
  const below = vi.fn<() => void>()
  window.addEventListener('keydown', below)
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  window.removeEventListener('keydown', below)
  return below.mock.calls.length > 0
}

beforeEach(() => {
  call.view = IDLE_VIEW
  call.active = false
  vi.clearAllMocks()
})
afterEach(cleanup)

describe('VoiceProvider: Esc', () => {
  it('hangs up while kovar is awake, and nothing underneath gets that Esc', () => {
    call.view = { ...IDLE_VIEW, status: 'listening' }
    call.active = true
    render(<VoiceProvider ws="Production">page</VoiceProvider>)
    expect(pressEsc()).toBe(false)
    expect(call.hangUp).toHaveBeenCalledTimes(1)
  })

  it('puts away a call that ended on a problem', () => {
    call.view = { ...IDLE_VIEW, status: 'closed', error: 'No mic' }
    render(<VoiceProvider ws="Production">page</VoiceProvider>)
    pressEsc()
    expect(call.dismiss).toHaveBeenCalledTimes(1)
  })

  it('leaves Esc alone with no call, or while a dialog or menu is on top', () => {
    render(<VoiceProvider ws="Production">page</VoiceProvider>)
    expect(pressEsc()).toBe(true)
    call.view = { ...IDLE_VIEW, status: 'speaking' }
    call.active = true
    const menu = document.createElement('div')
    menu.className = 'menu floating'
    document.body.append(menu)
    expect(pressEsc()).toBe(true)
    menu.remove()
    expect(call.hangUp).not.toHaveBeenCalled()
  })
})
