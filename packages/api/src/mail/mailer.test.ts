import { MailStore, openDatabase } from '@kovar/db'
import { describe, expect, it } from 'vitest'

import { createMailer, type OutgoingMail, type Transport } from './mailer.js'
import { seal, unseal } from './seal.js'
import { renderBody } from './templates.js'

const key = Buffer.alloc(32, 7)

function setup() {
  const store = new MailStore(openDatabase(':memory:'))
  const sent: Array<{ password: string; mail: OutgoingMail; port: number }> = []
  const transport: Transport = async (s, mail) => {
    sent.push({ password: s.password, mail, port: s.port })
  }
  return { store, sent, mailer: createMailer(store, key, { orgName: () => 'Navber', transport }) }
}

const smtp = {
  host: 'smtp.tem.scaleway.com',
  port: 465,
  user: 'u',
  fromAddress: 'kovar@example.com',
  fromName: 'kovar',
}

describe('mail', () => {
  it('seals the SMTP password, and only this key opens it', () => {
    const sealed = seal('s3cret', key)
    expect(sealed).not.toContain('s3cret')
    expect(unseal(sealed, key)).toBe('s3cret')
    expect(unseal(sealed, Buffer.alloc(32, 1))).toBeNull()
  })

  it('refuses to send before email is set up', async () => {
    const { mailer } = setup()
    expect(mailer.configured()).toBe(false)
    await expect(mailer.send('test', 'a@b.c', {})).rejects.toThrow('Settings › Mail')
  })

  it('sends kovar’s invite with the placeholders filled, or the words someone saved', async () => {
    const { store, sent, mailer } = setup()
    store.setSmtp({ ...smtp, passwordSealed: seal('s3cret', key) }, 'owner')
    const vars = {
      name: 'Dogu',
      inviter: 'Levende',
      workspace: 'Production',
      role: 'Producer',
      note: '',
      link: 'https://kovar.test/invite/ABCD',
      expires: '6 December',
    }
    await mailer.send('invite', 'dogu@example.com', vars)
    expect(sent[0]?.password).toBe('s3cret')
    expect(sent[0]?.mail).toMatchObject({
      to: 'dogu@example.com',
      subject: 'Levende invited you to join Navber on Kovar',
    })
    // From the organization, about its team; Kovar is the app it works in.
    expect(sent[0]?.mail.text).toContain('Levende would like you to join the Navber team on Kovar')
    // The details as a sheet above the button, in both versions.
    expect(sent[0]?.mail.text).toContain('Invited by: Levende\nStudio: Production\nJoining as: Producer')
    expect(sent[0]?.mail.html).toContain('You’re invited to Navber')
    expect(sent[0]?.mail.html).toContain('Link works until</td>')
    expect(sent[0]?.mail.text).toContain('Sent by Navber, whose team works in Kovar.')
    expect(sent[0]?.mail.html).toContain('src="cid:kovar-logo"')
    expect(sent[0]?.mail.html).toContain('>Join Navber</a>')
    expect(sent[0]?.mail.html).toContain('href="https://kovar.test/invite/ABCD"')
    store.setTemplate('invite', 'Welcome {{name}}', 'Salut {{name}}\n\n{{link}}', 'owner')
    await mailer.send('invite', 'dogu@example.com', vars)
    expect(sent[1]?.mail.subject).toBe('Welcome Dogu')
    expect(sent[1]?.mail.text).toBe(
      'Salut Dogu\n\nInvited by: Levende\nStudio: Production\nJoining as: Producer\nLink works until: 6 December\n\nhttps://kovar.test/invite/ABCD\n\n--\nSent by Navber, whose team works in Kovar.',
    )
  })

  it('sets a note apart as a quote from whoever wrote it, and leaves out facts with no value', () => {
    const { html, text } = renderBody(
      'Hi\n\n{{note}}\n\n{{link}}',
      { inviter: 'Alex', note: 'See you Thursday', link: 'https://x.test' },
      {
        facts: [
          { label: 'Invited by', value: '{{inviter}}' },
          { label: 'Studio', value: '{{workspace}}' },
        ],
      },
    )
    expect(html).toContain('A note from Alex')
    expect(html).toContain('Invited by</td>')
    expect(html).not.toContain('Studio</td>')
    expect(text).toBe(
      'Hi\n\nSee you Thursday\n\nInvited by: Alex\n\nhttps://x.test\n\n--\nSent from Kovar, your team’s app.',
    )
  })

  it('drops a paragraph whose placeholders came out empty, and escapes what it fills in', () => {
    const { text, html } = renderBody('Hi {{name}}\n\n{{note}}\n\nBye', { name: '<b>Rona</b>', note: '' })
    expect(text).toBe('Hi <b>Rona</b>\n\nBye\n\n--\nSent from Kovar, your team’s app.')
    expect(html).toContain('Hi &lt;b&gt;Rona&lt;/b&gt;')
    expect(html).not.toContain('<b>Rona')
  })
})
