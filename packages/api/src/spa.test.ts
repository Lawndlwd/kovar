import { describe, expect, it } from 'vitest'

import { absoluteLinkPicture, isAppPage, isOpencodeApi } from './spa.js'

describe('isAppPage', () => {
  it.each(['/', '/login', '/invite/abc', '/w', '/w/notes', '/w/notes/studio/pieces'])('serves %s as a page', (p) => {
    expect(isAppPage(p)).toBe(true)
  })

  it.each(['/invite', '/wx', '/kovar/api/health', '/api/info', '/assets/app.js', '/login/x'])(
    'never treats %s as a page',
    (p) => {
      expect(isAppPage(p)).toBe(false)
    },
  )
})

describe('isOpencodeApi', () => {
  it.each(['/api/info', '/api/session/ses_1/message?limit=5', '/api/event', '/api'])(
    'forwards %s to the AI server',
    (url) => {
      expect(isOpencodeApi(url)).toBe(true)
    },
  )

  it.each(['/', '/w/notes', '/kovar/api/health', '/session', '/assets/app.js', '/apis', '/server/x/session/y'])(
    'never forwards %s',
    (url) => {
      expect(isOpencodeApi(url)).toBe(false)
    },
  )
})

describe('absoluteLinkPicture', () => {
  it("gives the link preview picture the app's full address", () => {
    const html = '<meta property="og:image" content="/og-image.png" /><link rel="icon" href="/favicon.svg" />'
    expect(absoluteLinkPicture(html, 'https://kovar.example.com/')).toBe(
      '<meta property="og:image" content="https://kovar.example.com/og-image.png" /><link rel="icon" href="/favicon.svg" />',
    )
  })
})
