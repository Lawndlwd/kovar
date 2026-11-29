import { badRequest } from '@kovar/jobs'

/** The hosts a platform's post links live on; other platforms take any https link. */
const HOSTS: Partial<Record<string, RegExp>> = {
  youtube: /(^|\.)(youtube\.com|youtu\.be)$/,
  tiktok: /(^|\.)tiktok\.com$/,
  instagram: /(^|\.)instagram\.com$/,
  facebook: /(^|\.)(facebook\.com|fb\.watch)$/,
  x: /(^|\.)(x\.com|twitter\.com)$/,
  threads: /(^|\.)threads\.(net|com)$/,
  linkedin: /(^|\.)linkedin\.com$/,
}

/** A post's live link, checked: https, and on the platform's own site when kovar knows it. */
export function checkPostLink(platform: string, url: string): string {
  let u: URL
  try {
    u = new URL(url.trim())
  } catch {
    throw badRequest(`${platform}: not a link`)
  }
  if (u.protocol !== 'https:') throw badRequest(`${platform}: the link must start with https://`)
  const host = HOSTS[platform]
  if (host && !host.test(u.hostname)) throw badRequest(`${platform}: that isn't a ${platform} link`)
  return u.toString()
}
