# Agents: Claude Code, Codex, any MCP client

Kovar has a `kovar` command ([`kovar-cli`](../packages/cli), a package of its own) that signs an
AI agent in **as you**, through kovar's normal sign-in, and serves it kovar's tools over MCP. Nothing
is copied by hand: you approve the agent in the web app with your passkey, and it gets a token of its
own that you can revoke at any time.

```sh
npx kovar-cli login https://kovar.example.com     # approve it in the browser
claude mcp add kovar -- npx -y kovar-cli mcp      # give Claude Code the tools
```

## Install

Nothing to install beyond Node.js 20 or newer: `npx kovar-cli …` fetches it. To have `kovar` on
your PATH instead:

```sh
npm install -g kovar-cli
```

From a checkout of kovar (before it is published, or to try a change): `pnpm install && pnpm build`,
then `node /path/to/kovar/packages/cli/dist/cli.js` wherever this page says `kovar`.

Below, `kovar` means any of these.

## Sign in

```sh
kovar login https://kovar.example.com --name "Claude Code · MacBook"
```

1. The command asks kovar for a short code (`BCDF-GHJK`) and opens
   `https://kovar.example.com/connect?code=BCDF-GHJK` in your browser (`--no-browser` only prints it).
2. You sign in as usual if you aren't already, check that the page shows **the same code** as your
   terminal, and choose:
   - **Where it works**: one studio, or all the studios you are in.
   - **What it may do**:
     - *As an agent* (default): read, write pages, comment, upload, move pieces up to a review,
       record numbers. Never approve, post or change settings.
     - *With my role*: everything your own role allows.
     - *Read only*: read pieces, pages, comments and files; write nothing.
   - **For how long**: 1, 7, 30 or 90 days.
   - **The AI's memory and jobs** (owners and admins only, when the AI is on).
3. The command, which asks every few seconds, gets its token and keeps it in
   `~/.config/kovar/credentials.json` (readable by you only; `KOVAR_CREDENTIALS` moves it).

The agent never gets more than you have: *As an agent* for a reviewer or viewer leaves reading and
commenting. If your role changes or you leave a studio, the agent's reach changes with it.

```sh
kovar whoami    # who it acts as, its studios and role in each, until when
kovar logout    # its token stops working at once
```

## Tools

`kovar mcp` serves, over stdio:

| Tool | What |
|---|---|
| `kovar_whoami` | Who the agent is, its studios and its role in each |
| `studio_overview` | A studio's channels (context, audience, voice), series, pipeline |
| `studio_pieces`, `studio_piece` | List pieces; one piece with its pages, comments, posts and files |
| `studio_create_piece`, `studio_write_page` | Make a piece; write one of its pages |
| `studio_comment`, `studio_move` | Comment (`@name` tells someone); move to another stage |
| `studio_upload`, `studio_files` | Put a local file in the Library; list the Library |
| `studio_inbox`, `studio_mentions` | What waits for you; what people asked you |
| `studio_sprints` | The studio's sprints |
| `studio_numbers_due`, `studio_record_numbers` | Live posts whose numbers are due; record them |
| `kovar_memory`, `kovar_remember`, `kovar_jobs` | The AI's memory and jobs, when you gave it them |

Every call goes through the same routes and role checks as the web app: kovar refuses (403) what the
agent may not do, whatever the tool.

## What you see in kovar

- **Settings → Security → Agents**: your agents, what each may do and where, when it was last used,
  what it wrote (every write, refused ones too), and **Revoke**.
- **Studio settings → Agents → Signed-in agents**: every agent that reaches the studio, whose it is,
  its role there and what it did there. Whoever manages the studio can revoke one; that ends it
  everywhere.
- Pieces, pages and comments it writes are under your name, as you.

## Behind Cloudflare Access

The agent has no browser session, so give it a [service token](https://developers.cloudflare.com/cloudflare-one/identity/service-tokens/)
allowed by your Access application (a *Service Auth* policy), and set it when signing in:

```sh
CF_ACCESS_CLIENT_ID=… CF_ACCESS_CLIENT_SECRET=… kovar login https://kovar.example.com
```

It is kept with the sign-in, so `kovar mcp` needs nothing else. The approval page itself opens in
your browser behind Access as usual.

## Security

- **Device flow** ([RFC 8628](https://www.rfc-editor.org/rfc/rfc8628)). The code lives 10 minutes and
  works once; asking for codes is rate-limited per address. Only a signed-in member can approve one,
  from kovar's own page (same-origin, like every write).
- **Check the code, and that you started it.** Someone could send you a link to *their* code. The
  page says when a request came from another address than yours; decline anything you didn't start.
- **Tokens** (`kva_…`) are 256-bit random, stored only as a SHA-256 hash, shown to the agent once,
  and stop at their expiry, on `kovar logout`, or when revoked. They reach the studio routes,
  `/kovar/api/agent/me|logout` and, when granted, memory and jobs: nothing else (the gate refuses
  them on any other path, and a token never approves another agent or opens Settings).
- **Audit**: every write a token makes (method, path, status, studio, time) is kept and shown in
  Settings.

## Studio keys (the older way)

A studio key made in **Studio settings → Agents** (`kvr_…`) still works: it acts as its own handle
(`@claude-code`) with the agent role, in one studio. Set `KOVAR_URL` and `KOVAR_AGENT_KEY` for
`kovar mcp` (or the older `packages/jobs/dist/studio-mcp.js`). Prefer `kovar login`: no key to copy, tied to a
member, expiring.
