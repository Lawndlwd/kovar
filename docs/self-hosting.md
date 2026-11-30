# Self-hosting kovar

Everything about running kovar on your own server: deploy, security, files, agents and jobs.
Back to the [README](../README.md).

## How it fits together

```
browser ─► your HTTPS (a reverse proxy or a Cloudflare tunnel) ─► api :3001 ┐
             /, /w/*        the web app                                  │
             /kovar/api/*    studios, jobs, memory, settings REST          ├─ all mount WORKSPACES_HOST_DIR
             /api/*          forwarded to opencode :4096 (the chat)        │  at /workspace
                               └─ kovar-jobs MCP → .opencode/jobs/*.md    │
           scheduler ─► opencode API → runs jobs, logs, notifies         ┘
```

opencode has no public address: only the api (and the scheduler) reach it, inside the compose network.
The AI parts (chat, memory, jobs, skills & agents, voice, `@ai`) are optional: without an AI server
kovar is the studio app alone, and they don't appear. Every setting is in `.env.example`, with its
default: nothing about a host, a provider or a domain is built in.

## Workspaces

Every subfolder of `WORKSPACES_HOST_DIR` is a workspace (create one from the workspace menu or with
`mkdir`). Jobs for a workspace live in `<workspace>/.opencode/jobs/`:

```md
---
name: weekly-report
schedule: "14 15 * * 1"      # cron (Mondays 15:14), or instead:
# at: 2026-09-28T15:14       # one-shot; turns itself off after running
timezone: Europe/Paris       # optional, defaults to TZ
context: [notes/, data/q3.csv]   # read before starting
notify: always               # always | failure | never
enabled: true
# agent: job                 # default: the unattended "job" agent
# model: anthropic/claude-sonnet-5
---
Summarise this week's notes into reports/<ISO week>.md …
```

Runs are appended to `<name>.runs.jsonl` next to the job. Each run is a normal opencode session
titled `[job] <name> · <time>`: open it from **Jobs → Run history → [Open session ↗]**.

Jobs run with the `job` agent. It edits files and runs commands without asking, never asks
questions (nobody is there to answer), and is told to stay in its workspace. Its file tools are
confined to the workspace, but its shell commands aren't. Runs are aborted after
`JOB_TIMEOUT_MIN`.

## Deploy

One image, three optional parts, picked with `COMPOSE_PROFILES` (in `.env`, or your host's
environment):

| Setup | `COMPOSE_PROFILES` | Runs |
|---|---|---|
| Studio only | (empty) | `api` |
| With the AI | `ai` | `api`, `opencode`, `scheduler` |
| With the AI, behind a Cloudflare tunnel | `ai,tunnel` | all four, plus `cloudflared` |

1. Pick a host folder for the workspaces (e.g. `/srv/kovar/workspaces`) as `WORKSPACES_HOST_DIR`. It
   may be missing or root-owned: the containers hand it to their `node` user (uid 1000) on start.
2. Copy `.env.example` to `.env` and fill in `APP_URL` and what you use: a bucket (`KOVAR_S3_*`),
   notifications (`NTFY_*` or `NOTIFY_WEBHOOK_URL`), and for the AI `OPENCODE_PASSWORD` and
   `KOVAR_INTERNAL_TOKEN` (both `openssl rand -hex 32`), with your providers' keys
   (`ANTHROPIC_API_KEY`, `OPENROUTER_API_KEY`…) in the same file. It is the only place settings
   live: the AI container reads it too, minus kovar's own settings (`KOVAR_*`, `CF_*`,
   `CLOUDFLARE_*`, `GEMINI_API_KEY`), which it never gets.
3. Choose how people reach it:
   - **A reverse proxy on the host** (Traefik, Caddy, nginx, Dokploy's domains): the api listens on
     `127.0.0.1:3001` (`KOVAR_PUBLISH`); point HTTPS for `APP_URL` at it.
   - **A Cloudflare tunnel** (no open port): profile `tunnel`, `CLOUDFLARE_TUNNEL_TOKEN`, and the
     tunnel's public hostname → `http://api:3001`. Add a self-hosted Access application for it and
     set `CF_ACCESS_TEAM_DOMAIN` and `CF_ACCESS_AUD`: kovar then also checks the Access token.
4. `docker compose up -d --build` (on Dokploy: Create Service → Compose, this repo,
   `docker-compose.yml`, the same environment). The api log prints a one-time **setup code**; open
   `APP_URL/login`, enter it, create your passkey and save the recovery codes. Add a second passkey
   (phone, security key) in Settings → Security.

The AI server config starts from `ai-server/opencode.json` in this repo: on the first start of a fresh
`opencode-config` volume it is copied there and kovar merges in its own pieces (kovar-jobs MCP, job agent,
skills). From then on edit it in the app (Settings → AI server) and press Restart; the repo file is only
the seed. Keep secrets out of it — reference them as `{env:NAME}` and put NAME in `.env` (Dokploy → Environment).
Provider logins persist in the `opencode-data` volume.

> **Security:** with the AI on, the chat (and every job) can run any shell command on the mounted
> folders, so access is layered:
> 1. **As little public entry as possible**: the api listens on this machine only unless you open it,
>    and with the tunnel nothing is published at all. opencode and the scheduler are never reachable
>    from outside.
> 2. **Cloudflare Access** (optional) checks identity at the edge; kovar verifies the signed Access
>    token on every request, so nothing that went around Access gets in.
> 3. **Passkey sign-in** in kovar itself (no passwords), with one-time recovery codes. Sessions are
>    `__Host-` cookies (HttpOnly, Secure, SameSite=Strict), 12 h idle / 7 days max.
> 4. **One gate** for every request and WebSocket: exact Host (no DNS rebinding), same-origin only
>    (no CSRF), then the session. Repeated failures lock sign-in; every sign-in and change is
>    pushed to your notifications.
>
> Passkeys and sessions live in the `kovar-data` volume, mounted only in the api container — the AI
> never sees it. Lost every passkey and every recovery code? Another owner can add you again. If
> nobody can sign in, stop the api and empty the `credentials` table of the database in that volume
> (`kovar.db`; the studios are in the same file, so never delete it): on its next start the api
> prints a new setup code.

### If something goes wrong

| Symptom | Cause → fix |
|---|---|
| Tunnel **DOWN** | `CLOUDFLARE_TUNNEL_TOKEN` wrong or missing (the token only, not the whole `docker run` command) → fix it, redeploy; read the cloudflared container's log. |
| Cloudflare error **502 / 1033** | Tunnel route wrong → service type `HTTP`, URL `api:3001` (not `localhost`). |
| kovar says **421 Unknown host** | Tunnel route → *HTTP Settings* → **HTTP Host Header** = your hostname; check `APP_URL` for a typo. |
| kovar says **403 Cloudflare Access is required** | `CF_ACCESS_AUD` isn't this application's tag, or `CF_ACCESS_EMAIL` differs from the email you signed in with. |
| api container **exits at start** | A missing or invalid setting — the log names it (`kovar settings: …`). |
| **Setup code** expired or not found | Restart the api service: a new code is printed (only while no passkey exists). |
| **429 Too many attempts** | Wait (1 min, doubling up to 1 h). A lockout alert went to your notifications. |
| A page part is blank or blocked | The browser console names the resource the Content-Security-Policy blocked. |

Once it works, harden the Access application: Settings → Additional settings → cookie **HTTP Only**,
**Binding Cookie** and **SameSite: Strict**.

## Studios, files and agents

Studio data (pieces, pages, comments, posts, numbers, sprints, members) lives in kovar's database,
next to the accounts (`KOVAR_DATA_DIR`), never in the workspace folders. The workspace stays the
AI's working directory.

**Studio files.** Set `KOVAR_S3_ENDPOINT`, `KOVAR_S3_REGION`, `KOVAR_S3_ACCESS_KEY`,
`KOVAR_S3_SECRET_KEY` and `KOVAR_S3_BUCKET` (any S3-compatible store: Scaleway, AWS, R2, MinIO), with a
key that can read, write and delete in that bucket. The browser uploads and reads straight from the
bucket with links that expire, so videos never pass through the server; the bucket needs a CORS rule
allowing `PUT` and `GET` from your kovar address. Without a bucket, files are kept on the server's
disk (`KOVAR_MEDIA_DIR`, default `data/media`): fine for local dev. `KOVAR_MAX_UPLOAD_MB` caps a
file (default 5120).

**Agents.** Inside kovar, the AI works in studios as `@ai` (its tools reach the api's internal port
with `KOVAR_INTERNAL_TOKEN`). For Claude Code or any agent on a computer, run `npx kovar-cli login
https://kovar.example.com` there and approve it in the page that opens; it then works as you, within
what you allowed, and `claude mcp add kovar -- npx -y kovar-cli mcp` gives it the tools. Behind Cloudflare
Access it needs a service token. Everything about it, and the older studio keys: [Agents](agents.md).

**Numbers.** The `studio-numbers` skill reads due posts' numbers with an analytics tool connected to
the AI as an MCP server (vidIQ's, a platform's own…), using its read-only tools only, and records them.
Run it from chat or as a job.

