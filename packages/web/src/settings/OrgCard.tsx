import { useState } from 'react'

import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { useToast } from '../components/Dialog'
import { Field } from '../components/Field'
import { TextInput } from '../components/TextInput'
import { errorMessage } from '../helpers/format'
import { useOrg } from '../hooks/useOrg'
import { t } from '../i18n/t'

/**
 * The organization using kovar: its name is who invites and emails come from ("join the Acme Studio team
 * on Kovar"), never kovar. Owners change it; everyone else sees it.
 */
export function OrgCard({ canEdit }: { canEdit: boolean }) {
  const { org, rename } = useOrg()
  const toast = useToast()
  const saved = org.data?.name ?? ''
  const [typed, setTyped] = useState<string | null>(null)
  const name = typed ?? saved

  const save = async () => {
    try {
      await rename.mutateAsync(name.trim())
      setTyped(null)
      toast(t('settings.orgCard.organizationSaved'))
    } catch (err) {
      toast(errorMessage(err), 'bad')
    }
  }

  return (
    <Card title={t('settings.orgCard.organization')} meta={t('settings.orgCard.whoYourEmailsCome')}>
      {canEdit ? (
        <div className="row g8 fields">
          <Field className="grow" help={t('settings.orgCard.invitesSayJoinThe')}>
            <TextInput
              compact
              value={name}
              maxLength={80}
              placeholder={t('settings.orgCard.namePlaceholder')}
              aria-label={t('settings.orgCard.organizationName')}
              onChange={(e) => setTyped(e.target.value)}
            />
          </Field>
          <Button
            size="sm"
            variant="primary"
            busy={rename.isPending}
            disabled={name.trim() === saved}
            onClick={() => void save()}
          >
            {t('common.save')}
          </Button>
        </div>
      ) : (
        <span>{saved || '—'}</span>
      )}
    </Card>
  )
}
