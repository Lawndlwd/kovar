import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '../api'

const ORG_KEY = ['org']

/** The organization using kovar (its name, which its emails say), and renaming it (owners). */
export function useOrg() {
  const qc = useQueryClient()
  return {
    org: useQuery({ queryKey: ORG_KEY, queryFn: api.org }),
    rename: useMutation({
      mutationFn: (name: string) => api.setOrg(name),
      onSuccess: () => qc.invalidateQueries({ queryKey: ORG_KEY }),
    }),
  }
}
