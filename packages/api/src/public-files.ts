/**
 * The web build's files reachable without signing in: the app's icons, its install manifest and the
 * picture a pasted link shows. The browser, a phone's home screen and link previews ask for them
 * before anyone signs in.
 */
export const PUBLIC_FILES = [
  'favicon.ico',
  'favicon.svg',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'manifest.webmanifest',
  'og-image.png',
] as const
