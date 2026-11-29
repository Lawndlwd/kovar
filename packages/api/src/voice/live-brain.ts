// kovar's brain inside a Gemini Live call (live.ts): its prompt and its tools. Every call Gemini makes
// runs through that tool's own execute. Mechanics after EricTechPro/jarvis (livebrain.mjs):
//   - slow tools are NON_BLOCKING, so the voice says a short beat and stays free while they run;
//   - parallel calls are answered together, quick ones and slow ones in separate responses, so a slow
//     one never holds back what Gemini is waiting on;
//   - a call the user cut in on (toolCallCancellation) is aborted and gets no answer;
//   - a background agent's news waits until the call is quiet (listening, nothing running).
import { errorMessage } from '@kovar/jobs'

import { createLive, type Live, type LiveEvent, type LiveOptions, type ToolCall } from './live.js'
import { liveDeclarations, parseArgs, type VoiceTool } from './tool.js'

/** How the voice talks: added to the prompt of every call. */
const LIVE_GUIDANCE = `You're in a live voice call: everything you say is heard out loud the moment you say it, and they can cut in any time. Talk like on the phone: one to three short sentences, plain words. No markdown, lists, emoji, links, code, file paths or ids: they'd be read aloud. Name the piece, page or site instead. Before anything slow (the web, a background agent), say a short beat like "On it, one sec." and keep talking with them while it runs. When a result comes back, tell them briefly. Never say you don't know something about their studio before looking it up with your tools. Reply in the language they're speaking and keep that language for the whole call: switch only when they clearly switch.`

export type BrainEvent =
  | Exclude<LiveEvent, { type: 'toolCall' } | { type: 'toolCancel' }>
  | { type: 'tool'; id: string; name: string; args: Record<string, unknown> }
  | { type: 'toolEnd'; id: string; name: string; ok: boolean; output?: string }

export type LiveBrain = {
  readonly state: Live['state']
  start(): Promise<void>
  stop(): void
  /** True when nothing is going on in the call: not talking or thinking, and no tool running. */
  quiet(): boolean
  /** A background agent's news: into the call now if quiet, else at the next quiet moment. */
  news(text: string): void
  pushAudio(pcm: string): void
}

type Done = { id: string; name: string; ok: boolean; response: { output?: string; error?: string } }

export function createLiveBrain({
  emit,
  tools,
  system,
  search = false,
  ...liveOpts
}: Omit<LiveOptions, 'emit' | 'systemInstruction' | 'tools'> & {
  emit: (e: BrainEvent) => void
  tools: () => VoiceTool[]
  system: () => string
  /** Gemini's own Google Search (KOVAR_VOICE_SEARCH=1): only when the key's plan includes it. */
  search?: boolean
}): LiveBrain {
  const running = new Map<string, AbortController>()
  const held: string[] = []
  const quiet = () => live.state === 'listening' && running.size === 0
  const flush = () => {
    while (held.length && quiet()) live.pushNote(held.shift() ?? '')
  }

  const live = createLive({
    ...liveOpts,
    systemInstruction: () => `${system()}\n\n${LIVE_GUIDANCE}`,
    tools: () => liveDeclarations(tools(), search),
    emit: (e) => {
      if (e.type === 'toolCall') return batch(e.calls)
      if (e.type === 'toolCancel') {
        for (const id of e.ids) running.get(id)?.abort()
        return
      }
      emit(e)
      if (e.type === 'state') flush()
    },
  })

  const isSlow = (name: string) => tools().find((t) => t.name === name)?.slow === true

  function batch(calls: ToolCall[]) {
    for (const group of [calls.filter((c) => !isSlow(c.name)), calls.filter((c) => isSlow(c.name))])
      if (group.length) void answer(group)
  }

  async function answer(group: ToolCall[]) {
    const done = (await Promise.all(group.map(run))).filter((d): d is Done => d !== null)
    for (const d of done)
      emit({ type: 'toolEnd', id: d.id, name: d.name, ok: d.ok, output: d.response.output ?? d.response.error ?? '' })
    if (done.length) live.respond(done.map(({ id, name, response }) => ({ id, name, response })))
    flush()
  }

  async function run({ id, name, args }: ToolCall): Promise<Done | null> {
    const ac = new AbortController()
    running.set(id, ac)
    emit({ type: 'tool', id, name, args })
    const cancelled = new Promise<null>((resolve) => {
      ac.signal.addEventListener('abort', () => resolve(null), { once: true })
    })
    const work = (async (): Promise<Done | null> => {
      let response: Done['response']
      let ok = false
      try {
        const tool = tools().find((t) => t.name === name)
        if (!tool)
          throw new Error(
            `There is no tool "${name}". Tools: ${tools()
              .map((t) => t.name)
              .join(', ')}`,
          )
        response = { output: await tool.execute(parseArgs(tool, args), { signal: ac.signal }) }
        ok = true
      } catch (err) {
        response = { error: errorMessage(err) }
      }
      running.delete(id)
      if (ac.signal.aborted) flush()
      return ac.signal.aborted ? null : { id, name, ok, response }
    })()
    const r = await Promise.race([work, cancelled])
    if (!r) emit({ type: 'toolEnd', id, name, ok: false })
    return r
  }

  return {
    get state() {
      return live.state
    },
    start: () => live.start(),
    stop() {
      live.stop()
      held.length = 0
      for (const ac of running.values()) ac.abort()
    },
    quiet,
    news(text) {
      held.push(text)
      flush()
    },
    pushAudio: (pcm) => live.pushAudio(pcm),
  }
}
