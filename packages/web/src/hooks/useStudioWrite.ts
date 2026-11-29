import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { useToast } from '../components/Dialog'
import { errorMessage } from '../helpers/format'

/**
 * A change you make in the studio (approve, a setting, links…): busy while it runs, the studio
 * refreshed after, the error shown as a toast. Resolves to the write's result, or undefined when it failed.
 */
export function useStudioWrite(ws: string) {
  const qc = useQueryClient()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const run = async <T>(write: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true)
    try {
      const out = await write()
      await qc.invalidateQueries({ queryKey: ['studio', ws] })
      return out
    } catch (err) {
      toast(errorMessage(err), 'bad')
      return undefined
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}
