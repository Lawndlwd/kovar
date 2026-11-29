import { describe, expect, it } from 'vitest'

import { embedOf, linksIn, youtubeSrc } from './embeds'

describe('embedOf', () => {
  it('turns YouTube links into players, shorts standing tall', () => {
    expect(embedOf('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10')).toEqual({
      kind: 'youtube',
      id: 'dQw4w9WgXcQ',
      tall: false,
    })
    expect(embedOf('https://youtu.be/dQw4w9WgXcQ')).toEqual({ kind: 'youtube', id: 'dQw4w9WgXcQ', tall: false })
    expect(embedOf('https://youtube.com/shorts/dQw4w9WgXcQ')).toEqual({
      kind: 'youtube',
      id: 'dQw4w9WgXcQ',
      tall: true,
    })
    expect(embedOf('https://m.youtube.com/watch?v=short')).toBeNull()
    expect(youtubeSrc('dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0')
  })

  it('shows files by their extension, or by the name when the address has none', () => {
    expect(embedOf('https://cdn.example.com/a/logo.PNG?x=1')).toEqual({
      kind: 'image',
      src: 'https://cdn.example.com/a/logo.PNG?x=1',
    })
    expect(embedOf('/kovar/api/ws/me/studio/files/f1/raw', 'cut 9x16.mp4')).toEqual({
      kind: 'video',
      src: '/kovar/api/ws/me/studio/files/f1/raw',
    })
    expect(embedOf('/x/raw', 'brief.pdf')).toMatchObject({ kind: 'pdf' })
    expect(embedOf('/x/raw', 'voice.m4a')).toMatchObject({ kind: 'audio' })
  })

  it('leaves other links alone, and never runs a script address', () => {
    expect(embedOf('https://example.com/article')).toBeNull()
    expect(embedOf('javascript:alert(1)', 'x.png')).toBeNull()
    expect(embedOf('/w/me/studio/pieces/p1', 'BIX-3 · A piece')).toBeNull()
  })
})

describe('linksIn', () => {
  it('finds every link in a line, each once, without the full stop after it', () => {
    expect(linksIn('[cut.mp4](/f/raw)')).toEqual([{ text: 'cut.mp4', href: '/f/raw' }])
    expect(linksIn('YouTube scheduled 28/11 https://www.youtube.com/watch?v=udPwpwKZ_VI.')).toEqual([
      { href: 'https://www.youtube.com/watch?v=udPwpwKZ_VI', text: '' },
    ])
    expect(linksIn('see [a](https://x.y/a.png) and https://x.y/a.png and (https://youtu.be/dQw4w9WgXcQ)')).toEqual([
      { href: 'https://x.y/a.png', text: 'a' },
      { href: 'https://youtu.be/dQw4w9WgXcQ', text: '' },
    ])
    expect(linksIn('no links here')).toEqual([])
  })
})
