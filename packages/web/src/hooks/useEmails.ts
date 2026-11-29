import { useQuery } from '@tanstack/react-query'

import { api } from '../api'

/**
 * Whether the studio can send email now, how many more today, and its send history. Refreshed by
 * live events, one per email as they go out.
 */
export function useEmails(ws: string, enabled = true) {
  return useQuery({ queryKey: ['studio', ws, 'emails'], queryFn: () => api.emails(ws), enabled: !!ws && enabled })
}
