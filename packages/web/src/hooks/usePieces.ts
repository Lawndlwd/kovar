import { useQuery } from '@tanstack/react-query'

import { api } from '../api'

/** Every piece of the studio you can see, dropped ones included. */
export function usePieces(ws: string, enabled = true) {
  return useQuery({ queryKey: ['studio', ws, 'pieces'], queryFn: () => api.pieces(ws), enabled: !!ws && enabled })
}
