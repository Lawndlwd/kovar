import { describe, expect, it } from 'vitest'

import { readCliSettings } from './settings.js'

describe('readCliSettings', () => {
  it('uses a studio key only with its address, and the Access pair only whole', () => {
    expect(readCliSettings({ KOVAR_AGENT_KEY: 'kvr_x' }).key).toBeUndefined()
    expect(readCliSettings({ KOVAR_URL: 'https://k.test/', KOVAR_AGENT_KEY: 'kvr_x' })).toMatchObject({
      url: 'https://k.test',
      key: { url: 'https://k.test', key: 'kvr_x' },
    })
    expect(readCliSettings({ CF_ACCESS_CLIENT_ID: 'id' }).access).toBeUndefined()
  })

  it('keeps the sign-in in the home folder unless told otherwise', () => {
    expect(readCliSettings({}).credentials).toMatch(/\.config\/kovar\/credentials\.json$/)
    expect(readCliSettings({ KOVAR_CREDENTIALS: '/tmp/k.json' }).credentials).toBe('/tmp/k.json')
  })

  it('refuses a wrong address, naming it', () => {
    expect(() => readCliSettings({ KOVAR_URL: 'not a url' })).toThrow('KOVAR_URL')
  })
})
