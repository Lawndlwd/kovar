/** What this kovar has on, as the server says (GET /kovar/api/config.js, read before the app loads). */
export type Features = {
  /** The AI: chat, jobs, memory, skills & agents, @ai in pages. */
  ai: boolean
  /** The voice (the mic): needs the AI and a Gemini key. */
  voice: boolean
  /** Platforms offered when setting up a channel (any other can be typed). */
  platforms: string[]
  /** When a live post's numbers are read, in hours after posting. */
  checkpoints: number[]
}
