import { z } from 'zod'

import { serverMessage, t } from '../i18n/t'
import type { VoiceView } from '../types/voice'

export const IDLE_VIEW: VoiceView = { status: 'off', heard: '', said: '', tools: [], error: null }

/** kovar's little character beside the cursor: its radius, and the size its speech bubble plans for, px. */
export const BUDDY = { radius: 28, w: 280, h: 170 }

/** What the voice WebSocket sends the browser (api voice/live.ts, live-brain.ts, call.ts). */
const ServerEvent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('state'), state: z.enum(['connecting', 'listening', 'thinking', 'speaking', 'closed']) }),
  z.object({ type: z.literal('turn') }),
  z.object({ type: z.literal('audio'), id: z.string(), rate: z.number(), pcm: z.string() }),
  z.object({ type: z.literal('audioEnd'), id: z.string() }),
  z.object({ type: z.literal('caption'), who: z.enum(['user', 'kovar']), text: z.string(), done: z.boolean() }),
  z.object({ type: z.literal('interrupted') }),
  z.object({ type: z.literal('tool'), id: z.string(), name: z.string() }),
  z.object({ type: z.literal('toolEnd'), id: z.string(), name: z.string(), ok: z.boolean() }),
  z.object({ type: z.literal('open'), path: z.string() }),
  z.object({ type: z.literal('error'), reason: z.string(), message: z.string() }),
  z.object({ type: z.literal('ended'), reason: z.string() }),
])
export type VoiceServerEvent = z.infer<typeof ServerEvent>

/** One message from the voice socket, or null when it isn't one. */
export function parseServerEvent(text: string): VoiceServerEvent | null {
  try {
    const parsed = ServerEvent.safeParse(JSON.parse(text))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/** Plain words for a tool tag under the captions. */
export function toolLabel(name: string): string {
  const labels: Record<string, string> = {
    studio_overview: t('voice.helpers.tool.studioOverview'),
    find_pieces: t('voice.helpers.tool.findPieces'),
    read_piece: t('voice.helpers.tool.readPiece'),
    open_page: t('voice.helpers.tool.openPage'),
    memory_read: t('voice.helpers.tool.memoryRead'),
    memory_save: t('voice.helpers.tool.memorySave'),
    web_search: t('voice.helpers.tool.webSearch'),
    send_agent: t('voice.helpers.tool.sendAgent'),
    tell_agent: t('voice.helpers.tool.tellAgent'),
    stop_agent: t('voice.helpers.tool.stopAgent'),
    list_agents: t('voice.helpers.tool.listAgents'),
    agent_report: t('voice.helpers.tool.agentReport'),
  }
  return labels[name] ?? name.replaceAll('_', ' ')
}

/** The panel after one server event. */
export function voiceReduce(view: VoiceView, e: VoiceServerEvent): VoiceView {
  switch (e.type) {
    case 'state':
      return { ...view, status: e.state, ...(e.state === 'closed' ? { tools: [] } : {}) }
    case 'turn':
      return { ...view, heard: '' }
    case 'caption':
      return e.who === 'user' ? { ...view, heard: e.text } : { ...view, said: e.text }
    case 'interrupted':
      return { ...view, status: 'listening' }
    case 'tool':
      return { ...view, tools: [...view.tools.filter((tool) => tool.id !== e.id), { id: e.id, name: e.name }] }
    case 'toolEnd':
      return { ...view, tools: view.tools.filter((tool) => tool.id !== e.id) }
    case 'error':
      return { ...view, status: 'closed', error: serverMessage(e.message), tools: [] }
    case 'ended':
      return {
        ...view,
        status: 'closed',
        tools: [],
        ...(e.reason === 'silence' ? { error: t('voice.helpers.hungUpAfterTwo') } : {}),
      }
    case 'audio':
    case 'audioEnd':
    case 'open':
      return view
  }
}

/** How many sound bars ring the dashboard's giant mic. */
export const HERO_BARS = 72

/** What to say first, under the dashboard's giant mic. */
export const HERO_EXAMPLES = [
  t('voice.helpers.examples.waiting'),
  t('voice.helpers.examples.openNext'),
  t('voice.helpers.examples.sendAgent'),
  t('voice.helpers.examples.remember'),
]

/** The giant headline, by where the call is. */
export function heroHeadline(status: VoiceView['status']): string[] {
  switch (status) {
    case 'opening':
    case 'connecting':
      return [t('voice.helpers.headline.wakingUp'), t('voice.helpers.headline.theStudio')]
    case 'listening':
      return [t('voice.helpers.headline.allEars'), t('voice.helpers.headline.goOn')]
    case 'thinking':
      return [t('voice.helpers.headline.onIt'), t('voice.helpers.headline.oneSec')]
    case 'speaking':
      return [t('voice.helpers.headline.heres'), t('voice.helpers.headline.theThing')]
    case 'off':
    case 'closed':
      return [t('voice.helpers.headline.justSayIt'), t('voice.helpers.headline.makesItHappen')]
  }
}

/** The line under the giant mic. */
export function heroHint(status: VoiceView['status']): string {
  if (status === 'off' || status === 'closed') return t('voice.helpers.tapToTalk')
  if (status === 'opening' || status === 'connecting') return t('voice.helpers.connecting')
  return t('voice.helpers.tapToHangUp')
}
