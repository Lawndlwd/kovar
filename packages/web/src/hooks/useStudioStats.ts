import { useQuery } from '@tanstack/react-query'

import { api } from '../api'

/** Every post of the studio with its numbers. */
export function useStudioStats(ws: string) {
  return useQuery({ queryKey: ['studio', ws, 'stats'], queryFn: () => api.studioStats(ws), enabled: !!ws })
}
