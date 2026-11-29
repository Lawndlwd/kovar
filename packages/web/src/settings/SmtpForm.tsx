import { useState } from 'react'

import { Button } from '../components/Button'
import { useToast } from '../components/Dialog'
import { Field } from '../components/Field'
import { TextButton } from '../components/TextButton'
import { TextInput } from '../components/TextInput'
import { errorMessage } from '../helpers/format'
import { useMail } from '../hooks/useMail'
import { t } from '../i18n/t'
import type { SmtpView } from '../types/mail'

const FIELDS = ['host', 'port', 'user', 'fromAddress', 'fromName'] as const

const EMPTY: SmtpView = { host: '', port: 465, user: '', fromAddress: '', fromName: 'kovar', hasPassword: false }

/**
 * How kovar sends email: any SMTP server (your email provider's), the address
 * it sends from, and the password. The password is write-only: once saved it shows as "saved" and is
 * never sent back to the browser; leave it untouched to keep it.
 */
export function SmtpForm({ saved, myEmail }: { saved: SmtpView | null; myEmail: string | null }) {
  const mail = useMail()
  const toast = useToast()
  const [draft, setDraft] = useState<SmtpView>(saved ?? EMPTY)
  // null: keep the saved password; a string: the new one.
  const [password, setPassword] = useState<string | null>(saved?.hasPassword ? null : '')
  const [testTo, setTestTo] = useState('')
  const set = (patch: Partial<SmtpView>) => setDraft((d) => ({ ...d, ...patch }))
  // Typed but not saved yet: the test sends with what's saved, so it saves these first.
  const dirty =
    !saved || FIELDS.some((k) => draft[k] !== saved[k]) || (password !== null && (password !== '' || saved.hasPassword))

  /** Saves the form; whether it worked. */
  const save = async (): Promise<boolean> => {
    try {
      await mail.saveSmtp.mutateAsync({
        host: draft.host,
        port: draft.port,
        user: draft.user,
        fromAddress: draft.fromAddress,
        fromName: draft.fromName,
        ...(password === null ? {} : { password }),
      })
      setPassword(null)
      toast(t('settings.smtpForm.emailSettingsSaved'))
      return true
    } catch (err) {
      toast(errorMessage(err), 'bad')
      return false
    }
  }

  const test = async () => {
    if (dirty && !(await save())) return
    try {
      const { sentTo } = await mail.test.mutateAsync(testTo.trim() || undefined)
      toast(t('settings.smtpForm.testSentToSentto', { sentTo }))
    } catch (err) {
      toast(errorMessage(err), 'bad')
    }
  }

  return (
    <div className="col g16">
      <div className="row g12 wrap fields">
        <Field label={t('settings.smtpForm.smtpServer')} className="grow" help={t('settings.smtpForm.serverHelp')}>
          <TextInput
            mono
            value={draft.host}
            placeholder={t('settings.smtpForm.serverPlaceholder')}
            onChange={(e) => set({ host: e.target.value })}
          />
        </Field>
        <Field label={t('settings.smtpForm.port')} help={t('settings.smtpForm.n465Or2465Encrypted')}>
          <TextInput
            mono
            inputMode="numeric"
            style={{ width: 96 }}
            value={String(draft.port)}
            onChange={(e) => set({ port: Number(e.target.value.replaceAll(/\D/g, '')) || 0 })}
          />
        </Field>
      </div>
      <Field label={t('settings.smtpForm.username')} help={t('settings.smtpForm.usernameHelp')}>
        <TextInput mono value={draft.user} onChange={(e) => set({ user: e.target.value })} />
      </Field>
      <Field
        label={t('settings.smtpForm.password')}
        help={password === null ? t('settings.smtpForm.savedAndKeptSealed') : t('settings.smtpForm.passwordHelp')}
      >
        {password === null ? (
          <div className="row g12">
            <span className="mono muted">{t('settings.smtpForm.saved')}</span>
            <TextButton onClick={() => setPassword('')}>{t('settings.smtpForm.change')}</TextButton>
          </div>
        ) : (
          <TextInput
            mono
            type="password"
            autoComplete="new-password"
            value={password}
            placeholder={saved?.hasPassword ? t('settings.smtpForm.newPassword') : ''}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </Field>
      <div className="row g12 wrap fields">
        <Field label={t('settings.smtpForm.sendFrom')} className="grow" help={t('settings.smtpForm.fromHelp')}>
          <TextInput
            mono
            type="email"
            value={draft.fromAddress}
            placeholder={t('settings.smtpForm.kovarYourdomainCom')}
            onChange={(e) => set({ fromAddress: e.target.value })}
          />
        </Field>
        <Field label={t('settings.smtpForm.senderName')}>
          <TextInput value={draft.fromName} onChange={(e) => set({ fromName: e.target.value })} />
        </Field>
      </div>
      <div className="row g8 wrap">
        <Button
          size="sm"
          variant="primary"
          busy={mail.saveSmtp.isPending}
          disabled={!draft.host || !draft.fromAddress || !draft.port}
          onClick={() => void save()}
        >
          {t('common.save')}
        </Button>
        <span className="grow" />
        <TextInput
          compact
          type="email"
          style={{ width: 240 }}
          value={testTo}
          placeholder={myEmail ?? t('settings.smtpForm.sendATestTo')}
          aria-label={t('settings.smtpForm.sendATestEmail')}
          onChange={(e) => setTestTo(e.target.value)}
        />
        <Button
          size="sm"
          busy={mail.test.isPending || mail.saveSmtp.isPending}
          disabled={(!saved && !dirty) || (!testTo.trim() && !myEmail)}
          onClick={() => void test()}
        >
          {t('settings.smtpForm.sendTest')}
        </Button>
      </div>
    </div>
  )
}
