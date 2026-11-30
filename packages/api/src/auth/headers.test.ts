import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { PERMISSIONS_POLICY, pageCsp } from './headers.js'

const allowed = (feature: string) => PERMISSIONS_POLICY.split(', ').find((p) => p.startsWith(`${feature}=`))

describe('PERMISSIONS_POLICY', () => {
  it("lets kovar's own pages use the microphone (the voice call), and nothing else", () => {
    expect(allowed('microphone')).toBe('microphone=(self)')
    expect(allowed('camera')).toBe('camera=()')
    expect(allowed('geolocation')).toBe('geolocation=()')
  })
})

async function indexHtml(): Promise<string> {
  const file = path.join(await mkdtemp(path.join(tmpdir(), 'csp-')), 'index.html')
  await writeFile(file, '<html><script>theme()</script></html>')
  return file
}

const directive = (csp: string, name: string) => csp.split('; ').find((d) => d.startsWith(`${name} `)) ?? ''

describe('pageCsp', () => {
  it('only calls home, shows https pictures and YouTube players from links, and allows the inline script by hash', async () => {
    const csp = pageCsp(await indexHtml())
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self'")
    expect(directive(csp, 'img-src')).toBe("img-src 'self' data: blob: https:")
    expect(directive(csp, 'frame-src')).toBe("frame-src 'self' https://www.youtube-nocookie.com")
    expect(directive(csp, 'object-src')).toBe("object-src 'none'")
    expect(directive(csp, 'script-src')).toMatch(/'sha256-/)
  })

  it('lets videos and PDFs come from the bucket, and uploads go to it, when there is one', async () => {
    const csp = pageCsp(await indexHtml(), ['https://s3.fr-par.scw.cloud'])
    expect(directive(csp, 'media-src')).toBe("media-src 'self' blob: https://s3.fr-par.scw.cloud")
    expect(directive(csp, 'frame-src')).toContain('https://s3.fr-par.scw.cloud')
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self' https://s3.fr-par.scw.cloud")
  })
})
