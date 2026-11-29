import { describe, expect, it } from 'vitest'

import { toolsUsed } from './chatSteps'

describe('a run of steps', () => {
  it('names each tool once, in order, with how many times it ran', () => {
    expect(
      toolsUsed([
        { type: 'reasoning' },
        { type: 'tool-call', toolName: 'skill' },
        { type: 'tool-call', toolName: 'execute' },
        { type: 'reasoning' },
        { type: 'tool-call', toolName: 'execute' },
      ]),
    ).toBe('skill · execute ×2')
    expect(toolsUsed([{ type: 'reasoning' }])).toBe('')
  })
})
