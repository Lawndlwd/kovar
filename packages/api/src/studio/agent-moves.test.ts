import type { Stage } from '@kovar/db'
import { describe, expect, it } from 'vitest'

import { agentMayMove } from './agent-moves.js'

const stage = (id: string, position: number, kind: Stage['kind'] = 'make', review = false): Stage => ({
  id,
  studioId: 's',
  name: id,
  kind,
  review,
  backTo: null,
  numbers: false,
  doneBy: '',
  position,
})

const STAGES = [
  stage('idea', 0, 'idea'),
  stage('script', 1, 'make', true),
  stage('production', 2),
  stage('check', 3, 'make', true),
  stage('post', 4, 'post'),
  stage('live', 5, 'live'),
]

describe('agentMayMove', () => {
  it('lets an agent bring a piece into a review stage, or back', () => {
    expect(() => agentMayMove(STAGES, 'idea', 'script')).not.toThrow()
    expect(() => agentMayMove(STAGES, 'production', 'check')).not.toThrow()
    expect(() => agentMayMove(STAGES, 'check', 'idea')).not.toThrow()
  })

  it('never past a review, nor to posting', () => {
    expect(() => agentMayMove(STAGES, 'idea', 'production')).toThrow('script needs a person')
    expect(() => agentMayMove(STAGES, 'script', 'production')).toThrow('script needs a person')
    expect(() => agentMayMove(STAGES, 'production', 'post')).toThrow('for people')
    expect(() => agentMayMove(STAGES, 'production', 'live')).toThrow('for people')
  })
})
