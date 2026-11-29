import { api } from '../api'
import { language } from '../i18n/t'
import type { LinkTarget } from '../types/links'
import type { PieceSummary, Stage, StudioFile } from '../types/studio'
import { fileKind } from './upload'
import { wsUrl } from './urls'

/**
 * What a piece's page can link with `[[`: the studio's files (newest first, by name, with their kind)
 * and the other pieces ("BIX-3 · Title", with their stage). Dropped pieces are left out.
 */
export function linkTargets(
  ws: string,
  files: StudioFile[],
  pieces: PieceSummary[],
  stages: Stage[],
  here?: string,
): LinkTarget[] {
  return [
    ...files
      .toSorted((a, b) => b.createdAt - a.createdAt)
      .map((f) => ({
        id: f.id,
        label: f.name,
        href: api.fileUrl(ws, f.id),
        kind: 'file' as const,
        meta: fileKind(f.mime).toLocaleUpperCase(language),
      })),
    ...pieces
      .filter((p) => !p.dropped && p.id !== here)
      .map((p) => ({
        id: p.id,
        label: `${p.key} · ${p.title}`,
        href: wsUrl(ws, `studio/pieces/${encodeURIComponent(p.id)}`),
        kind: 'piece' as const,
        meta: (stages.find((s) => s.id === p.stageId)?.name ?? '').toLocaleUpperCase(language),
      })),
  ]
}
