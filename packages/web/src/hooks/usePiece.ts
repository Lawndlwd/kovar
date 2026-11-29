import { useQuery } from '@tanstack/react-query'

import { api } from '../api'

/** One piece with its pages, activity and posts. */
export function usePiece(ws: string, id: string) {
  return useQuery({ queryKey: ['studio', ws, 'piece', id], queryFn: () => api.piece(ws, id), enabled: !!ws && !!id })
}
