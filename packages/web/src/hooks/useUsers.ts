import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '../api'

const USERS_KEY = ['auth', 'users']

export function useUsers() {
  return useQuery({ queryKey: USERS_KEY, queryFn: api.users })
}

export function useCurrentUser() {
  const status = useQuery({ queryKey: ['auth', 'status'], queryFn: api.authStatus })
  return status.data?.user
}

export function useUpdateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string
      patch: { name?: string; email?: string; avatar?: string; role?: string }
    }) => api.updateUser(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
  })
}

export function useDeleteUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.deleteUser(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
  })
}
