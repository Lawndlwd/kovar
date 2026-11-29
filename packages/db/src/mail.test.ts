import { describe, expect, it } from 'vitest'

import { openDatabase } from './database.js'
import { MailStore } from './mail.js'
import { SettingsStore } from './settings.js'

describe('mail settings', () => {
  it('keep the SMTP settings and the templates someone saved, and reset a template', () => {
    const mail = new MailStore(openDatabase(':memory:'), () => 7)
    expect(mail.smtp()).toBeUndefined()
    const smtp = {
      host: 'smtp.tem.scaleway.com',
      port: 465,
      user: 'u',
      fromAddress: 'kovar@example.com',
      fromName: 'kovar',
      passwordSealed: 'sealed',
    }
    mail.setSmtp(smtp, 'owner')
    expect(mail.smtp()).toEqual(smtp)
    mail.setTemplate('invite', 'Join {{workspace}}', 'Hi {{name}}', 'owner')
    expect(mail.template('invite')).toMatchObject({ subject: 'Join {{workspace}}', updatedAt: 7, updatedBy: 'owner' })
    mail.resetTemplate('invite')
    expect(mail.template('invite')).toBeUndefined()
  })
})

describe('organization', () => {
  it('keeps the name its owner gave it', () => {
    const settings = new SettingsStore(openDatabase(':memory:'))
    expect(settings.orgName()).toBe('')
    settings.setOrgName('Navber', 'owner')
    expect(settings.orgName()).toBe('Navber')
  })
})
