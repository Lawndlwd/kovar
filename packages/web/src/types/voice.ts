/** Where the call is: the server's Live states, plus the browser's own. */
type VoiceStatus = 'off' | 'opening' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'closed'

/** What the call panel shows. */
export type VoiceView = {
  status: VoiceStatus
  /** What they're saying or last said. */
  heard: string
  /** kovar's reply so far, or its last one. */
  said: string
  /** Tools running now. */
  tools: Array<{ id: string; name: string }>
  error: string | null
}
