// A run of the AI's steps (its thinking and the tools it used) folded into one line of the chat.

type Step = { type: 'reasoning' } | { type: 'tool-call'; toolName: string }

/** The tools a run of steps used, in the order first used, each with how many times: "skill · execute ×3". */
export function toolsUsed(steps: readonly Step[]): string {
  const counts = new Map<string, number>()
  for (const s of steps) if (s.type === 'tool-call') counts.set(s.toolName, (counts.get(s.toolName) ?? 0) + 1)
  return [...counts].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)).join(' · ')
}
