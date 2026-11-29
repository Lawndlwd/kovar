import { httpError } from '@kovar/jobs'
import express from 'express'
import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { serve } from '../test/serve.js'
import { errorHandler } from './error-handler.js'

describe('the error handler', () => {
  it('says why for a server error thrown on purpose, and hides an unexpected one', async () => {
    const app = express()
    app.get('/meant', () => {
      throw httpError(503, 'Email isn’t set up')
    })
    app.get('/bug', () => {
      throw new Error('ENOENT /srv/secret/path')
    })
    app.use(errorHandler)
    const srv = await serve(app)
    expect((await request(srv).get('/meant')).body).toEqual({ error: 'Email isn’t set up' })
    expect((await request(srv).get('/bug')).body).toEqual({ error: 'Internal error' })
  })
})
