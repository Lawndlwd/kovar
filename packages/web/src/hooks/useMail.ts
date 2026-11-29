import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '../api'
import type { SmtpInput } from '../types/mail'

const MAIL_KEY = ['mail']

/** Settings › Mail (owners): how kovar sends email and its templates, and saving them. */
export function useMail(enabled = true) {
  const qc = useQueryClient()
  const changed = () => qc.invalidateQueries({ queryKey: MAIL_KEY })
  return {
    settings: useQuery({ queryKey: MAIL_KEY, queryFn: api.mail, enabled }),
    saveSmtp: useMutation({ mutationFn: (input: SmtpInput) => api.saveSmtp(input), onSuccess: changed }),
    test: useMutation({ mutationFn: (to?: string) => api.sendTestMail(to) }),
    saveTemplate: useMutation({
      mutationFn: ({ kind, subject, body }: { kind: string; subject: string; body: string }) =>
        api.saveMailTemplate(kind, subject, body),
      onSuccess: changed,
    }),
    resetTemplate: useMutation({ mutationFn: (kind: string) => api.resetMailTemplate(kind), onSuccess: changed }),
  }
}
