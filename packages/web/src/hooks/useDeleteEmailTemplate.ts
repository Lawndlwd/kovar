import { api } from '../api'
import { useConfirm } from '../components/Dialog'
import { t } from '../i18n/t'
import { useStudioWrite } from './useStudioWrite'

/** Deletes one of the studio's email templates, after asking. Resolves to whether it went. */
export function useDeleteEmailTemplate(ws: string) {
  const confirm = useConfirm()
  const { run } = useStudioWrite(ws)
  return async (template: { id: string; name: string }): Promise<boolean> => {
    const yes = await confirm({
      title: t('settings.emailTemplatePanel.deleteTitle', { name: template.name }),
      body: t('settings.emailTemplatePanel.deleteBody'),
      confirmLabel: t('settings.emailTemplatePanel.delete'),
      destructive: true,
    })
    if (!yes) return false
    return (await run(() => api.deleteEmailTemplate(ws, template.id))) !== undefined
  }
}
