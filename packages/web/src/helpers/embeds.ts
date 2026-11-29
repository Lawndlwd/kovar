/** What a link can show in a page: a YouTube player, or the file itself (picture, video, sound, PDF). */
export type Embed =
  | { kind: 'youtube'; id: string; tall: boolean }
  | { kind: 'image' | 'video' | 'audio' | 'pdf'; src: string }

const KIND: Record<string, 'image' | 'video' | 'audio' | 'pdf'> = {
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  gif: 'image',
  webp: 'image',
  avif: 'image',
  svg: 'image',
  mp4: 'video',
  webm: 'video',
  mov: 'video',
  m4v: 'video',
  mp3: 'audio',
  m4a: 'audio',
  wav: 'audio',
  ogg: 'audio',
  aac: 'audio',
  pdf: 'pdf',
}

/** The extension of a path or a file name ("cut.MP4" → "mp4"). */
const extOf = (s: string) => /\.([a-z0-9]{2,5})$/i.exec(s.trim())?.[1]?.toLowerCase()

const youtubeId = (u: URL): { id: string; tall: boolean } | null => {
  const host = u.hostname.replace(/^(www|m)\./, '')
  const parts = u.pathname.split('/').filter(Boolean)
  let id: string | undefined
  let tall = false
  if (host === 'youtu.be') id = parts[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parts[0] === 'watch') id = u.searchParams.get('v') ?? undefined
    else if (parts[0] === 'shorts') {
      id = parts[1]
      tall = true
    } else if (parts[0] === 'embed' || parts[0] === 'live') id = parts[1]
  }
  return id && /^[\w-]{11}$/.test(id) ? { id, tall } : null
}

/**
 * What a link shows when it stands alone on its line: YouTube (watch, youtu.be, shorts, live) as a
 * player; a picture, video, sound or PDF (by the link's extension, or its text's: a studio file's
 * address has none, its name does) as itself. Anything else stays a link.
 */
export function embedOf(href: string, text = ''): Embed | null {
  let u: URL
  try {
    u = new URL(href, 'https://kovar.invalid')
  } catch {
    return null
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
  const yt = youtubeId(u)
  if (yt) return { kind: 'youtube', ...yt }
  const kind = KIND[extOf(u.pathname) ?? ''] ?? KIND[extOf(text) ?? '']
  return kind ? { kind, src: href } : null
}

/** The YouTube player for a video, from YouTube's no-cookie domain. */
export const youtubeSrc = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?rel=0`

/**
 * Every link in a line of markdown, in order and each once: "[name](href)" and bare addresses (a dot
 * or bracket closing the sentence is not part of them).
 */
export function linksIn(line: string): Array<{ href: string; text: string }> {
  const out: Array<{ href: string; text: string }> = []
  const seen = new Set<string>()
  const add = (href: string, text: string) => {
    if (!href || seen.has(href)) return
    seen.add(href)
    out.push({ href, text })
  }
  const rest = line.replaceAll(/\[([^\]]*)\]\(([^)\s]+)\)/g, (_, text: string, href: string) => {
    add(href, text)
    return ' '
  })
  for (const m of rest.matchAll(/https?:\/\/[^\s<>()]+/g)) add(m[0].replace(/[.,;:!?'"]+$/, ''), '')
  return out
}
