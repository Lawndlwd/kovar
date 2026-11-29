import { useQuery } from '@tanstack/react-query'

import { api, ApiError } from '../api'

/**
 * The workspace's studio (settings, members, your role), or null when the workspace isn't a studio
 * yet (404). Not a member of it: an error with status 403 (helpers/studio isForbidden).
 * Refreshed by live events.
 */
export function useStudio(ws: string) {
  return useQuery({
    queryKey: ['studio', ws, 'config'],
    queryFn: async () => {
      try {
        return await api.studio(ws)
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null
        throw err
      }
    },
    enabled: !!ws,
  })
}
