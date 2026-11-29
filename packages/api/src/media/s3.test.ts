import { describe, expect, it } from 'vitest'

import { presign, s3FromEnv } from './s3.js'

// The example credentials and expected signature from AWS's own documentation
// ("Authenticating Requests: Using Query Parameters").
const AWS_EXAMPLE = {
  region: 'us-east-1',
  accessKey: 'AKIAIOSFODNN7EXAMPLE',
  secretKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
}

describe('presign', () => {
  it('signs exactly like AWS documents it', () => {
    const url = presign(AWS_EXAMPLE, 'https://examplebucket.s3.amazonaws.com', '/test.txt', {
      expires: 86400,
      now: new Date('2013-05-24T00:00:00Z'),
    })
    expect(url).toBe(
      'https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256' +
        '&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request' +
        '&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host' +
        '&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404',
    )
  })

  it('encodes names with spaces and Arabic letters', () => {
    const url = presign(AWS_EXAMPLE, 'https://s3.example.com', '/b/d/حالة 1.mp4')
    expect(url).toContain('/b/d/%D8%AD%D8%A7%D9%84%D8%A9%201.mp4?')
  })
})

describe('the bucket settings', () => {
  it('reads the settings only when all four are set', () => {
    expect(s3FromEnv({ KOVAR_S3_ENDPOINT: 'https://s3.fr-par.scw.cloud/' })).toBeUndefined()
    expect(
      s3FromEnv({
        KOVAR_S3_ENDPOINT: 'https://s3.fr-par.scw.cloud/',
        KOVAR_S3_REGION: 'fr-par',
        KOVAR_S3_ACCESS_KEY: 'k',
        KOVAR_S3_SECRET_KEY: 's',
      }),
    ).toMatchObject({ endpoint: 'https://s3.fr-par.scw.cloud' })
  })
})
