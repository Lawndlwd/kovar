import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { useToast } from '../components/Dialog'
import { errorMessage } from '../helpers/format'
import { uploadFile } from '../helpers/upload'
import type { StudioFile } from '../types/studio'

/** A file on its way to the Library: its size (bytes) and how far along (0–1). */
export type Uploading = { key: string; name: string; size: number; done: number }

/**
 * Uploads to the studio's Library with progress; the Library refreshes as each one lands. A failed
 * upload is said in a toast and left out of the result.
 */
export function useUploads(ws: string) {
  const qc = useQueryClient()
  const toast = useToast()
  const [list, setList] = useState<Uploading[]>([])

  const one = async (file: File, where: { pieceId?: string | null; folderId?: string | null }) => {
    const key = crypto.randomUUID()
    setList((l) => [...l, { key, name: file.name, size: file.size, done: 0 }])
    try {
      const made = await uploadFile(ws, file, where, (done) =>
        setList((l) => l.map((u) => (u.key === key ? { ...u, done } : u))),
      )
      void qc.invalidateQueries({ queryKey: ['studio', ws] })
      return made
    } catch (err) {
      toast(`${file.name}: ${errorMessage(err)}`, 'bad')
      throw err
    } finally {
      setList((l) => l.filter((u) => u.key !== key))
    }
  }

  const start = async (files: File[], where: { pieceId?: string | null; folderId?: string | null } = {}) => {
    const made: StudioFile[] = []
    for (const f of files) {
      const file = await one(f, where).catch(() => null)
      if (file) made.push(file)
    }
    return made
  }

  return { uploading: list, start, one }
}
