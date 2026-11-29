import { createHash, createHmac } from 'node:crypto'

// Signed links to an S3-compatible bucket (AWS, Scaleway, R2, MinIO…): AWS Signature V4 in the
// query string, path-style URLs. The studio Library uploads and reads its files with them
// (studio/file-storage.ts), so the bytes go straight between the browser and the bucket.

export type S3Settings = {
  /** e.g. https://s3.eu-west-1.amazonaws.com or your provider’s S3 endpoint */
  endpoint: string
  region: string
  accessKey: string
  secretKey: string
}

/** The server's bucket access, from KOVAR_S3_ENDPOINT / _REGION / _ACCESS_KEY / _SECRET_KEY. */
export function s3FromEnv(env: NodeJS.ProcessEnv): S3Settings | undefined {
  const { KOVAR_S3_ENDPOINT: endpoint, KOVAR_S3_REGION: region } = env
  const { KOVAR_S3_ACCESS_KEY: accessKey, KOVAR_S3_SECRET_KEY: secretKey } = env
  if (!endpoint || !region || !accessKey || !secretKey) return undefined
  return { endpoint: endpoint.replace(/\/+$/, ''), region, accessKey, secretKey }
}

/** RFC 3986 encoding, as SigV4 wants it (everything but A-Z a-z 0-9 - _ . ~). */
const enc = (s: string) =>
  encodeURIComponent(s).replaceAll(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)

const hmac = (key: Buffer | string, data: string) => createHmac('sha256', key).update(data).digest()
const sha256 = (data: string) => createHash('sha256').update(data).digest('hex')
const amzDate = (d: Date) =>
  d
    .toISOString()
    .replaceAll(/[-:]/g, '')
    .replace(/\.\d{3}/, '')

/**
 * A pre-signed URL (GET by default) for `path` (already starting with "/", unencoded) on `origin`,
 * valid `expires` seconds, with `query` signed along.
 */
export function presign(
  s: Pick<S3Settings, 'region' | 'accessKey' | 'secretKey'>,
  origin: string,
  pathname: string,
  opts: {
    expires?: number
    now?: Date
    query?: Record<string, string>
    method?: 'GET' | 'PUT' | 'HEAD' | 'DELETE'
  } = {},
): string {
  const now = opts.now ?? new Date()
  const stamp = amzDate(now)
  const day = stamp.slice(0, 8)
  const scope = `${day}/${s.region}/s3/aws4_request`
  const host = new URL(origin).host
  const params: Record<string, string> = {
    ...opts.query,
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${s.accessKey}/${scope}`,
    'X-Amz-Date': stamp,
    'X-Amz-Expires': String(opts.expires ?? 3600),
    'X-Amz-SignedHeaders': 'host',
  }
  const query = Object.keys(params)
    .toSorted()
    .map((k) => `${enc(k)}=${enc(params[k] ?? '')}`)
    .join('&')
  const uri = pathname.split('/').map(enc).join('/')
  const canonical = [opts.method ?? 'GET', uri, query, `host:${host}`, '', 'host', 'UNSIGNED-PAYLOAD'].join('\n')
  const toSign = ['AWS4-HMAC-SHA256', stamp, scope, sha256(canonical)].join('\n')
  const key = hmac(hmac(hmac(hmac(`AWS4${s.secretKey}`, day), s.region), 's3'), 'aws4_request')
  const signature = createHmac('sha256', key).update(toSign).digest('hex')
  return `${origin}${uri}?${query}&X-Amz-Signature=${signature}`
}
