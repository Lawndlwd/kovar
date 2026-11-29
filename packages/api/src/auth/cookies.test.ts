import { describe, expect, it } from 'vitest'

import { cookieJar, parseCookies } from './cookies.js'

describe('cookies', () => {
  it('parses a cookie header', () => {
    const c = parseCookies('a=1; __Host-kovar-session=abc%3D; a=2; broken; bad=%E0')
    expect(c.get('a')).toBe('1')
    expect(c.get('__Host-kovar-session')).toBe('abc=')
    expect(c.has('bad')).toBe(false)
    expect(parseCookies(undefined).size).toBe(0)
  })

  it('writes strict __Host- cookies over HTTPS', () => {
    const jar = cookieJar('https://kovar.example.com')
    expect(jar.session).toBe('__Host-kovar-session')
    const set = jar.set(jar.session, 'v', 60_000)
    for (const flag of ['Path=/', 'Secure', 'HttpOnly', 'SameSite=Strict', 'Max-Age=60']) expect(set).toContain(flag)
    expect(set).not.toContain('Domain')
  })

  it('leaves out Secure on http://localhost, where Safari would drop the cookie', () => {
    const jar = cookieJar('http://localhost:5173')
    expect([jar.session, jar.ceremony]).toEqual(['kovar-session', 'kovar-ceremony'])
    const set = jar.set(jar.ceremony, 'v', 60_000)
    expect(set).not.toContain('Secure')
    for (const flag of ['Path=/', 'HttpOnly', 'SameSite=Strict']) expect(set).toContain(flag)
  })
})
