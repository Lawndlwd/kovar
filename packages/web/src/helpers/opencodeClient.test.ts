import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import pkg from '../../package.json'

// The chat's client is generated from one opencode server version: it must be the one kovar runs.

describe('@opencode/client', () => {
  it("is pinned to the AI server's version", () => {
    const dockerfile = readFileSync(new URL('../../../../Dockerfile', import.meta.url), 'utf8')
    const server = /ARG OPENCODE_VERSION=(\S+)/.exec(dockerfile)?.[1]
    expect(pkg.dependencies['@opencode/client']).toBe(server)
  })
})
