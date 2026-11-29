// Cookies: parsed by hand (two cookies, no dependency). Over HTTPS they use the __Host- prefix and
// Secure, so the browser only accepts them over HTTPS, for this exact host, on path "/": no subdomain
// or plain-HTTP page can set or overwrite them. On http://localhost (development only: config.ts
// refuses any other plain-HTTP address) Safari drops Secure cookies, and with them every sign-in and
// invite, so there they go without the prefix and Secure.

/** The cookie names and how to write one, for the app at `origin`. */
export function cookieJar(origin: string) {
  const https = origin.startsWith('https:')
  const name = (base: string) => (https ? `__Host-${base}` : base)
  return {
    /** The signed-in session. */
    session: name('kovar-session'),
    /** Binds a passkey ceremony (options → answer) to the browser that started it. */
    ceremony: name('kovar-ceremony'),
    /** A strict, script-proof cookie. `maxAgeMs` 0 deletes it. */
    set: (cookieName: string, value: string, maxAgeMs: number) =>
      `${cookieName}=${encodeURIComponent(value)}; Path=/;${https ? ' Secure;' : ''} HttpOnly; SameSite=Strict; Max-Age=${Math.floor(maxAgeMs / 1000)}`,
  }
}

export function parseCookies(header: string | undefined): Map<string, string> {
  const out = new Map<string, string>()
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    const name = part.slice(0, i).trim()
    // First one wins, like browsers send the most specific first.
    if (!out.has(name)) {
      try {
        out.set(name, decodeURIComponent(part.slice(i + 1).trim()))
      } catch {
        // A malformed value is ignored, never trusted.
      }
    }
  }
  return out
}
