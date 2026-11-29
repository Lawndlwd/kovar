import { useQuery } from '@tanstack/react-query'

import { api } from '../api'

/** The studio's email templates (Settings › Emails). Refreshed by live events. */
export function useEmailTemplates(ws: string, enabled = true) {
  return useQuery({
    queryKey: ['studio', ws, 'emailTemplates'],
    queryFn: () => api.emailTemplates(ws),
    enabled: !!ws && enabled,
  })
}
