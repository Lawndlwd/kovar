import { useQuery } from '@tanstack/react-query'

import { api } from '../api'

/** The studio's contacts (Settings › Contacts). Refreshed by live events. */
export function useContacts(ws: string, enabled = true) {
  return useQuery({ queryKey: ['studio', ws, 'contacts'], queryFn: () => api.contacts(ws), enabled: !!ws && enabled })
}
