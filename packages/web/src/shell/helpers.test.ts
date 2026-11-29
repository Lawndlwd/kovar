import { describe, expect, it } from 'vitest'

import { wsUrl } from '../helpers/urls'
import { isTabPath, sideAsIcons } from './helpers'

describe('isTabPath', () => {
  it('knows the sections the tab bar shows, including their sub-pages', () => {
    expect(isTabPath('me', wsUrl('me', 'chat'))).toBe(true)
    expect(isTabPath('me', `${wsUrl('me', 'studio')}/pieces`)).toBe(true)
  })

  it('leaves everything else to "More"', () => {
    expect(isTabPath('me', wsUrl('me', 'memory'))).toBe(false)
    expect(isTabPath('me', wsUrl('me', 'settings'))).toBe(false)
  })
})

describe('sideAsIcons', () => {
  it('keeps your own choice when the chat is closed', () => {
    expect(sideAsIcons('rail', '0', '1')).toBe(false)
    expect(sideAsIcons('rail', '1', '1')).toBe(true)
    expect(sideAsIcons('full', '1', '0')).toBe(true)
  })

  it('beside the chat, follows its own choice and leaves yours alone', () => {
    expect(sideAsIcons('split', '0', '1')).toBe(true)
    expect(sideAsIcons('split', '1', '0')).toBe(false)
  })
})
