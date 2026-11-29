import { encodePath } from './paths'

// App URLs. Workspace pages live under /w/<ws>/…; each path segment is encoded.

export const wsUrl = (ws: string, rest = '') => `/w/${encodeURIComponent(ws)}${rest ? `/${rest}` : ''}`

export const fileUrl = (ws: string, p: string) => wsUrl(ws, `files/${encodePath(p)}`)

/** The OpenCode page, or one of its library files. */
export const libraryUrl = (ws: string, path = '') => wsUrl(ws, `opencode${path ? `/${encodePath(path)}` : ''}`)

export const sessionUrl = (ws: string, sessionId: string) => wsUrl(ws, `chat?session=${encodeURIComponent(sessionId)}`)
