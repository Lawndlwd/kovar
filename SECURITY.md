# Security policy

## Reporting a vulnerability

**Please don't open a public issue.**

Report it privately: [**Report a vulnerability**](https://github.com/Lawndlwd/kovar/security/advisories/new)
(GitHub → Security → Advisories).

Include what you found, how to reproduce it, and what an attacker could do. You'll get an answer
within a few days. Once it's fixed, we'll credit you in the advisory unless you'd rather not.

## Supported versions

Only the latest release on `main` gets security fixes.

## Scope

Especially welcome: anything that gets past the sign-in gate (Host check, same-origin, passkey
session, Cloudflare Access), reaches the AI server from outside, escapes a workspace, or lets a role
do more than it should.

How kovar is protected by design: [docs/self-hosting.md](docs/self-hosting.md#deploy).
