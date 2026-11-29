import { describe, expect, it } from 'vitest'

import { aiEnabled, readSettings } from './settings.js'

describe('settings', () => {
  it('turns the AI on with its password, on the local server unless told otherwise', () => {
    expect(aiEnabled(readSettings({}))).toBe(false)
    expect(readSettings({ OPENCODE_PASSWORD: 'p' }).ai).toEqual({ url: 'http://127.0.0.1:4096', password: 'p' })
    expect(readSettings({ OPENCODE_PASSWORD: 'p', OPENCODE_URL: 'http://ai:4096/' }).ai?.url).toBe('http://ai:4096')
  })

  it('treats blank values as not set and keeps the defaults', () => {
    const s = readSettings({ OPENCODE_PASSWORD: '  ', JOB_TIMEOUT_MIN: '' })
    expect(s.ai).toBeUndefined()
    expect(s.jobs).toEqual({ defaultAgent: 'job', timeoutMin: 30 })
  })

  it('refuses a wrong value, naming the setting', () => {
    expect(() => readSettings({ JOB_TIMEOUT_MIN: 'soon' })).toThrow('JOB_TIMEOUT_MIN')
    expect(() => readSettings({ OPENCODE_URL: 'not a url' })).toThrow('OPENCODE_URL')
    expect(() => readSettings({ NTFY_TOPIC: 'alerts' })).toThrow('NTFY_URL')
  })

  it('sends notifications to ntfy, a webhook, both or neither', () => {
    expect(readSettings({}).notify).toEqual({ ntfy: undefined, webhook: undefined })
    expect(
      readSettings({
        NTFY_URL: 'https://ntfy.example/',
        NTFY_TOPIC: 't',
        NOTIFY_WEBHOOK_URL: 'https://hooks.example/x',
      }).notify,
    ).toEqual({
      ntfy: { url: 'https://ntfy.example', topic: 't', token: undefined },
      webhook: 'https://hooks.example/x',
    })
  })
})
