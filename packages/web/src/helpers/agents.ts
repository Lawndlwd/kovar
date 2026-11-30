import { t } from '../i18n/t'
import type { AgentAccess, AgentActivity, AgentGrant } from '../types/agents'

/** What a member may let an agent do, each in plain words (the approval page, the lists). */
export const ACCESS_LABEL: Record<AgentAccess, string> = {
  agent: t('helpers.agents.access.agent'),
  member: t('helpers.agents.access.member'),
  read: t('helpers.agents.access.read'),
}

export const ACCESS_HINT: Record<AgentAccess, string> = {
  agent: t('helpers.agents.accessHint.agent'),
  member: t('helpers.agents.accessHint.member'),
  read: t('helpers.agents.accessHint.read'),
}

/** How long a sign-in lasts, as offered. */
export const AGENT_DAYS: Array<AgentGrant['days']> = [1, 7, 30, 90]

/** The writes the audit knows by name: method, the path after /kovar/api, its words. */
const ACTIONS: Array<[string, RegExp, string]> = [
  ['POST', /\/studio\/pieces$/, t('helpers.agents.did.createdPiece')],
  ['POST', /\/studio\/pieces\/[^/]+\/pages$/, t('helpers.agents.did.addedPage')],
  ['PUT', /\/studio\/pieces\/[^/]+\/pages\/[^/]+$/, t('helpers.agents.did.wrotePage')],
  ['POST', /\/studio\/pieces\/[^/]+\/comments$/, t('helpers.agents.did.commented')],
  ['POST', /\/studio\/pieces\/[^/]+\/move$/, t('helpers.agents.did.moved')],
  ['POST', /\/studio\/pieces\/[^/]+\/posts\/[^/]+\/numbers$/, t('helpers.agents.did.numbers')],
  ['POST', /\/studio\/files$/, t('helpers.agents.did.uploaded')],
  ['POST', /\/memory$/, t('helpers.agents.did.remembered')],
  ['POST', /\/agent\/logout$/, t('helpers.agents.did.signedOut')],
]

/** One line of an agent's audit: "Wrote a page", "PATCH /ws/x/studio/ (refused)". */
export function activityLabel(a: Pick<AgentActivity, 'method' | 'path' | 'status'>): string {
  const path = a.path.replace(/^\/kovar\/api/, '')
  const known = ACTIONS.find(([method, re]) => method === a.method && re.test(path))
  const what = known ? known[2] : `${a.method} ${path}`
  return a.status >= 400 ? t('helpers.agents.refused', { what, status: a.status }) : what
}
