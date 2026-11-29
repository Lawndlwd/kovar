import type { Stage } from '@kovar/db'
import { httpError } from '@kovar/jobs'

/**
 * Where an agent may move a piece: back anywhere, forward up to (into) the next review stage, and
 * never into a stage for posting or posted ones. Reviews and posting are people's; throws 403 otherwise.
 */
export function agentMayMove(stages: Stage[], fromId: string, toId: string): void {
  const from = stages.find((s) => s.id === fromId)
  const to = stages.find((s) => s.id === toId)
  if (!from || !to) return
  if (to.kind === 'post' || to.kind === 'live')
    throw httpError(403, `Moving a piece to ${to.name} is for people: they post it`)
  const passed = stages.find((s) => s.review && s.position >= from.position && s.position < to.position)
  if (passed) throw httpError(403, `${passed.name} needs a person's review first: move it there and say so`)
}
