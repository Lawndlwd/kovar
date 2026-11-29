import type { StudioConfig } from '@kovar/db'

/** Who the voice is: kovar itself, the studio's assistant. Never an imitation of a film or a person. */
const PERSONA = `You are kovar, the voice of this production studio's app. You are calm, warm and quick, and you call the user by their first name now and then. kovar makes videos, carousels and other pieces with its team; it never posts, schedules or logs into a social account. Anything that would send, publish or delete needs the user's own spoken yes first.`

/** The studio as the voice should know it: channels with their context, series and stages. */
export function studioContext(config: StudioConfig | undefined): string {
  if (!config) return 'This workspace is not a studio yet.'
  const channels = config.channels.map((c) =>
    [
      `- ${c.name}${c.language ? ` (${c.language})` : ''}${c.platforms.length ? ` on ${c.platforms.join(', ')}` : ''}`,
      c.about ? `  About: ${c.about}` : '',
      c.audience ? `  For: ${c.audience}` : '',
      c.voice ? `  Voice: ${c.voice}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  )
  return [
    `Studio "${config.studio.name}".`,
    channels.length ? `Channels:\n${channels.join('\n')}` : 'No channels yet.',
    config.series.length ? `Series: ${config.series.map((s) => `${s.key} = ${s.name}`).join(', ')}.` : '',
    `Stages, in order: ${config.stages.map((s) => `${s.name}${s.review ? ' (review)' : ''}`).join(' → ')}.`,
  ]
    .filter(Boolean)
    .join('\n')
}

/** The call's instructions: who it is, who it talks to, what they're looking at, the studio and memory. */
export function voicePrompt(input: {
  userName: string
  workspace: string
  page: string
  now: Date
  studio: string
  memory: string
  agents: string
}): string {
  return [
    PERSONA,
    `You're talking with ${input.userName}, in the workspace "${input.workspace}". They are looking at the page ${input.page || 'home'}. It is ${input.now.toUTCString()}.`,
    `<studio>\n${input.studio}\n</studio>`,
    input.memory,
    input.agents ? `<agents>\nTheir background agents right now:\n${input.agents}\n</agents>` : '',
  ]
    .filter(Boolean)
    .join('\n\n')
}
