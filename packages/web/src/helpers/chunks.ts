/** When the page last reloaded itself for a missing chunk (sessionStorage, per tab). */
const KEY = 'kovar:chunk-reload'
/** One reload per this window: a chunk still missing after it is a real error, shown to the user. */
const WINDOW_MS = 30_000

type Env = {
  storage: Pick<Storage, 'getItem' | 'setItem'>
  reload: () => void
  now: () => number
}

const browser = (): Env => ({
  storage: sessionStorage,
  reload: () => window.location.reload(),
  now: Date.now,
})

/**
 * Loads a lazy view's code. After a deploy, an open tab still asks for the old chunk names, which
 * no longer exist: instead of a blank page, reload once to get the new ones. If it fails again
 * soon after, the error goes to the nearest error boundary.
 */
export async function loadChunk<T>(load: () => Promise<T>, env: Env = browser()): Promise<T> {
  try {
    return await load()
  } catch (err) {
    const last = Number(env.storage.getItem(KEY) ?? 0)
    if (env.now() - last < WINDOW_MS) throw err
    env.storage.setItem(KEY, String(env.now()))
    env.reload()
    // The page is going away; never settle so nothing renders an error in the meantime.
    return new Promise<T>(() => {})
  }
}
