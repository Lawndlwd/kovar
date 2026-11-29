import { useQuery } from '@tanstack/react-query'

import { api } from '../api'

/** What waits for you in the studio: decisions, posts to make, mentions; `done`: what you cleared lately. */
export function useInbox(ws: string, enabled = true, done = false) {
  return useQuery({
    queryKey: ['studio', ws, 'inbox', done ? 'done' : 'open'],
    queryFn: () => api.inbox(ws, done),
    enabled: !!ws && enabled,
  })
}
