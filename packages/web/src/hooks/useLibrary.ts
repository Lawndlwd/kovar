import { useQuery } from '@tanstack/react-query'

import { api } from '../api'

const LIBRARY_KEEP = 30 * 60_000

/** The studio's Library: where files are kept, its folders and files. */
export function useLibrary(ws: string, enabled = true) {
  return useQuery({
    queryKey: ['studio', ws, 'library'],
    queryFn: () => api.library(ws),
    enabled: !!ws && enabled,
    // Kept 30 minutes between visits: any change in the studio (an upload, a move, a delete) arrives as
    // a live event that refreshes it at once (useWorkspaceEvents), so it is never stale for that long.
    staleTime: LIBRARY_KEEP,
    gcTime: LIBRARY_KEEP,
  })
}
