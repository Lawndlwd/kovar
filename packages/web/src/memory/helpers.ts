import { t } from '../i18n/t'
import type { MemoryScope, MemoryType } from '../types/memory'

export const TYPE_INFO: Record<MemoryType, { label: string; hint: string }> = {
  rule: { label: t('memory.helpers.rule'), hint: t('memory.helpers.anInstructionToFollow') },
  preference: { label: t('memory.helpers.preference'), hint: t('memory.helpers.whatYouLike') },
  habit: { label: t('memory.helpers.habit'), hint: t('memory.helpers.howYouUsuallyWork') },
  fact: { label: t('memory.helpers.fact'), hint: t('memory.helpers.contextWorthKnowing') },
}

export const scopeName = (scope: MemoryScope, ws: string) =>
  scope === 'global' ? t('memory.helpers.everywhere') : t('memory.helpers.onlyIn', { ws })
