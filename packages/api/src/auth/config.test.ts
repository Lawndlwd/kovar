import { describe, expect, it } from 'vitest'

import { authConfig, authConfigFromEnv, teamHost } from './config.js'

describe('teamHost', () => {
  it.each([
    'levende.cloudflareaccess.com',
    'https://levende.cloudflareaccess.com',
    'https://Levende.cloudflareaccess.com/',
  ])('accepts %s', (v) => {
    expect(teamHost(v)).toBe('levende.cloudflareaccess.com')
  })

  it.each(['http://levende.cloudflareaccess.com', 'evil.test', 'levende.cloudflareaccess.com.evil.test', ''])(
    'refuses %s',
    (v) => {
      expect(() => teamHost(v)).toThrow('CF_ACCESS_TEAM_DOMAIN')
    },
  )
})

describe('authConfigFromEnv', () => {
  it('reads the app address and Cloudflare Access', () => {
    const cfg = authConfigFromEnv({
      APP_URL: 'https://kovar.levende.net',
      KOVAR_DATA_DIR: '/kovar-data',
      CF_ACCESS_TEAM_DOMAIN: 'https://levende.cloudflareaccess.com',
      CF_ACCESS_AUD: ' aud-tag ',
    })
    expect(cfg).toMatchObject({
      origin: 'https://kovar.levende.net',
      host: 'kovar.levende.net',
      rpId: 'kovar.levende.net',
      dbPath: '/kovar-data/kovar.db',
    })
    expect(cfg.cfAccess).toEqual({ teamDomain: 'levende.cloudflareaccess.com', aud: 'aud-tag', email: undefined })
  })

  it('needs APP_URL, and both Access values or neither', () => {
    expect(() => authConfigFromEnv({})).toThrow('APP_URL')
    expect(() => authConfigFromEnv({ APP_URL: 'https://z.test', CF_ACCESS_AUD: 'x' })).toThrow('both')
  })

  it('needs a data volume in production', () => {
    expect(() => authConfigFromEnv({ APP_URL: 'https://z.test', NODE_ENV: 'production' })).toThrow('KOVAR_DATA_DIR')
  })

  it('refuses plain http except on localhost', () => {
    expect(() => authConfig('http://kovar.levende.net', '/x')).toThrow('https')
    expect(authConfig('http://localhost:5173', '/x').origin).toBe('http://localhost:5173')
  })
})
