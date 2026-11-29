import { useQuery } from '@tanstack/react-query'

import { api } from '../api'

/** The studio's sprints, oldest first, with their typed progress. */
export function useSprints(ws: string, enabled = true) {
  return useQuery({ queryKey: ['studio', ws, 'sprints'], queryFn: () => api.sprints(ws), enabled: !!ws && enabled })
}
