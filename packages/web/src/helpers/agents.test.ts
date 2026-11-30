import { describe, expect, it } from 'vitest'

import { activityLabel } from './agents'

describe('activityLabel', () => {
  it('names the writes it knows', () => {
    expect(activityLabel({ method: 'PUT', path: '/kovar/api/ws/prod/studio/pieces/p1/pages/g1', status: 200 })).toBe(
      'Wrote a page',
    )
    expect(activityLabel({ method: 'POST', path: '/kovar/api/ws/prod/studio/pieces/p1/comments', status: 201 })).toBe(
      'Commented',
    )
  })

  it('shows any other write as it was made, and says when kovar refused it', () => {
    expect(activityLabel({ method: 'PATCH', path: '/kovar/api/ws/prod/studio/', status: 403 })).toBe(
      'PATCH /ws/prod/studio/ (refused: 403)',
    )
  })
})
