// The organization using kovar: its name, which its emails and invites say (they come from it, not
// from kovar). Everyone signed in reads it; owners change it.
import type { SettingsStore } from '@kovar/db'
import { Router } from 'express'
import { z } from 'zod'

import { needOwner, sessionOf } from './auth/guard.js'
import type { Auth } from './auth/service.js'

const OrgBody = z.object({ name: z.string().trim().max(80) })

export function orgRoutes(auth: Auth, settings: SettingsStore): Router {
  const r = Router()
  r.get('/', (req, res) => {
    if (!sessionOf(req)) {
      res.status(401).json({ error: 'Not signed in' })
      return
    }
    res.json({ name: settings.orgName() })
  })
  r.put('/', (req, res) => {
    const { user } = needOwner(auth, req)
    settings.setOrgName(OrgBody.parse(req.body).name, user.id)
    res.status(204).end()
  })
  return r
}
