import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '../api'
import type { InviteInput } from '../types/auth'

const INVITES_KEY = ['auth', 'invites']

/** Invites waiting to be accepted (owners only), and making, re-sending and revoking them. */
export function useInvites(enabled = true) {
  const qc = useQueryClient()
  const changed = () => qc.invalidateQueries({ queryKey: INVITES_KEY })
  return {
    list: useQuery({ queryKey: INVITES_KEY, queryFn: api.invites, enabled }),
    create: useMutation({ mutationFn: (input: InviteInput) => api.createInvite(input), onSuccess: changed }),
    resend: useMutation({ mutationFn: (id: string) => api.resendInvite(id), onSuccess: changed }),
    revoke: useMutation({ mutationFn: (id: string) => api.revokeInvite(id), onSuccess: changed }),
  }
}
