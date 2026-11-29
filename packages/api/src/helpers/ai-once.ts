import { errorMessage, type OpencodeClient } from '@kovar/jobs'

// One short run of kovar's AI that answers right away (a voice lookup, a drafted email): a session
// with one prompt, watched through opencode's events with polling as the fallback, its answer handed
// back as text.

/** The parts of kovar's opencode client a run uses. */
export type OnceClient = Pick<OpencodeClient, 'createSession' | 'promptAsync' | 'sessionResult' | 'abort' | 'subscribe'>

export type OnceOptions = {
  /** The workspace folder it runs in. */
  dir: string
  /** The session's title. */
  title: string
  prompt: string
  /** opencode agent; "provider/model", else opencode's default. */
  agent: string
  model?: string | undefined
  timeoutMs: number
  pollMs: number
  signal?: AbortSignal | undefined
  /** What it is, in errors ("The lookup took too long"). */
  what: string
  /** Called with the new session's id (so it can be claimed for whoever asked). */
  onSession?: ((sessionId: string) => void) | undefined
}

/**
 * Runs `prompt` once and resolves with the answer when the run is over. Rejects when the run fails,
 * takes longer than `timeoutMs` or `signal` aborts; the run is stopped then.
 */
async function askOnce(client: OnceClient, o: OnceOptions): Promise<string> {
  const sessionId = await client.createSession(o.dir, o.title, {
    agent: o.agent,
    ...(o.model ? { model: o.model } : {}),
  })
  o.onSession?.(sessionId)
  return new Promise<string>((resolve, reject) => {
    let over = false
    let checking = false
    const stopEvents = client.subscribe((e) => {
      if (
        e.sessionID === sessionId &&
        e.type?.startsWith('session.execution.') &&
        e.type !== 'session.execution.started'
      )
        void check()
    })
    const poll = setInterval(() => void check(), o.pollMs)
    const timeout = setTimeout(() => fail(new Error(`${o.what} took too long`)), o.timeoutMs)
    const onAbort = () => fail(new Error(`${o.what} was stopped`))
    o.signal?.addEventListener('abort', onAbort, { once: true })

    // Read through a function after an await: the run may have ended meanwhile.
    const isOver = () => over
    function finish() {
      over = true
      stopEvents()
      clearInterval(poll)
      clearTimeout(timeout)
      o.signal?.removeEventListener('abort', onAbort)
    }
    function fail(err: Error) {
      if (over) return
      finish()
      void client.abort(sessionId)
      reject(err)
    }
    async function check() {
      if (over || checking) return
      checking = true
      try {
        const res = await client.sessionResult(sessionId)
        if (isOver() || !res.done) return
        finish()
        if (res.failed) reject(new Error(res.error ?? `${o.what} failed`))
        else resolve(res.text)
      } catch {
        // the next event or poll tries again
      } finally {
        checking = false
      }
    }

    client.promptAsync(sessionId, o.prompt).catch((err: unknown) => {
      fail(new Error(`${o.what} didn't start: ${errorMessage(err)}`, { cause: err }))
    })
  })
}

/** Runs with `agent`, and with `fallbackAgent` when opencode doesn't know that agent yet (not restarted since it was added). */
export async function askOnceWithFallback(
  client: OnceClient,
  o: OnceOptions,
  fallbackAgent: string | undefined,
): Promise<string> {
  try {
    return await askOnce(client, o)
  } catch (err) {
    if (!fallbackAgent || !/agent not found/i.test(errorMessage(err)) || o.signal?.aborted) throw err
    return askOnce(client, { ...o, agent: fallbackAgent })
  }
}
