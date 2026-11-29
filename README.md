# Kovar

A **production studio** for teams that make content for social accounts: videos, images,
carousels, audio, text. Every piece goes from idea to posted through your own pipeline, with
reviews, pages, files, a calendar, sprints and numbers, and, if you want one, an AI (opencode, or
any agent with a key, such as Claude Code) working beside the team. **Kovar never posts anything to a social account**: you post, then
paste the links.

- **Studio setup**: a workspace becomes a studio in three steps: its name and what it makes, its
  channels (one audience, one language, one or more platforms, an optional running number like
  `CASE #{n}`), and its series (a kind of piece and the pages a new one starts with). Change any of
  it later in Studio settings, with the pipeline (stages, review steps, where "send back" goes).
- **Pieces**: a board by stage (drag to move) and a table. Each piece has pages edited in a
  Notion-style editor (`@` mentions people and agents, drop or paste files), comments, activity,
  files, a post date and a sprint. Review stages wait for a person: approve, or send back with a
  note. Pasting the live links moves it to Live.
- **Inbox**: what waits for you: pieces to approve, new versions, posts to make, mentions.
- **Dashboard, calendar, sprints**: posts against each channel's daily goal, the best posts, a week
  or month calendar to give ready pieces a date, and sprints (a goal over a few weeks, with progress
  you type and the pieces made for it).
- **Library**: the studio's drive, in folders or on pieces. Files go straight to any S3-compatible
  bucket (or the server's disk).
- **Numbers**: views and likes at checkpoints after posting (24 h, 3 days and 7 days by default),
  read by an agent with an analytics tool (read-only) or typed by hand (yours win).
- **Members, roles, agents**: owners, producers, reviewers, viewers, optionally limited to some
  channels; agents (the AI, Claude Code with a key) write but never approve, post or change
  settings.
- **Chat**: kovar's own chat with [opencode](https://opencode.ai) (⌘J), in the app's language and
  look: answers stream in with their thinking and the tools they used, permission questions and forms
  are answered in place, `/` lists commands, and each conversation picks its model and agent. Each
  person's conversations are their own: no one else can list, open or follow them. Opened on the
  current workspace, with kovar's studio tools. Its config is editable in **Settings → AI**.
- **Memory**: what the AI knows about you and how you work, as small markdown pages (rules,
  preferences, habits, facts), global or per workspace, read on every message.
- **Jobs**: ask the AI in chat to do something at a time or on a schedule ("every morning at 9,
  update the studio numbers"). Runs are logged and you get a push notification (ntfy or a webhook).
- **Team**: sign in with passkeys; the owner invites members with shareable links.

The AI parts (chat, memory, jobs, skills & agents, voice, `@ai`) are optional: without an AI server
kovar is the studio app alone, and they don't appear. Everything is set in `.env` (see
`.env.example`, every setting with its default): nothing about a host, a provider or a domain is
built in.

```
browser ─► your HTTPS (a reverse proxy or a Cloudflare tunnel) ─► api :3001 ┐
             /, /w/*        the web app                                  │
             /kovar/api/*    studios, jobs, memory, settings REST          ├─ all mount WORKSPACES_HOST_DIR
             /api/*          forwarded to opencode :4096 (the chat)        │  at /workspace
                               └─ kovar-jobs MCP → .opencode/jobs/*.md    │
           scheduler ─► opencode API → runs jobs, logs, notifies         ┘
```
opencode has no public address: only the api (and the scheduler) reach it, inside the compose network.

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
   `KOVAR_INTERNAL_TOKEN` (both `openssl rand -hex 32`), with your providers' keys in `ai.env`
   (only the AI container gets them).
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
the seed. Keep secrets out of it — reference them as `{env:NAME}` and put NAME in `ai.env`.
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
with `KOVAR_INTERNAL_TOKEN`). For Claude Code on your Mac, make a key in **Studio settings →
Agents** and run the command it shows:

```sh
claude mcp add kovar-studio --env KOVAR_URL=https://kovar.example.com --env KOVAR_AGENT_KEY=kvr_… \
  -- node /path/to/kovar/packages/jobs/dist/studio-mcp.js
```

Behind Cloudflare Access, add a service token (`--env CF_ACCESS_CLIENT_ID=… --env
CF_ACCESS_CLIENT_SECRET=…`). Claude Code then reads pieces, writes pages, comments, uploads cuts from
the Mac to the Library and answers when someone writes `@claude-code` in a page or comment. Revoke
the key in the same place.

**Numbers.** The `studio-numbers` skill reads due posts' numbers with an analytics tool connected to
the AI as an MCP server (vidIQ's, a platform's own…), using its read-only tools only, and records them.
Run it from chat or as a job.

## Local

Node 24 or later, pnpm, opencode installed:

```sh
pnpm install && pnpm build
pnpm dev:opencode      # opencode on :4096
pnpm dev               # api :3001 (+ scheduler), web :5173 — open http://localhost:5173
                       # first run: the api prints a setup code → /login → create a passkey (data/auth)
pnpm dev:preview       # optional: a throwaway copy with no sign-in and its own database, on :5174
```

It uses `WORKSPACES_ROOT` (default `data/workspaces`). Keep workspaces **outside** any git repo
(e.g. `WORKSPACES_ROOT=~/kovar-workspaces` for both): inside one, opencode treats the whole
repo as the project and its `@` file list misses new files. Put provider keys in `.env`.

`pnpm dev:opencode` copies `ai-server/opencode.json` once to `data/opencode/config/` (the same file the
app's Settings edits), merges in kovar's pieces, and never reads or touches `~/.config/opencode`.

## Upgrading

**Optional parts and settings.** The AI and the Cloudflare tunnel are now optional Compose profiles.
An existing deployment keeps its setup by adding `COMPOSE_PROFILES=ai,tunnel` to its environment.
AI provider keys (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, any custom one…) are no longer passed by
name: put them in `ai.env` next to `docker-compose.yml`, which only the AI container reads. `NTFY_URL` has no default any more: set it
(e.g. `https://ntfy.sh`) next to `NTFY_TOPIC`. Without a bucket, Docker keeps Library files in the
`kovar-data` volume (`KOVAR_MEDIA_DIR`), no longer inside the container. Every setting is in
`.env.example`.

**The studio release** replaces Files, Boards, Calendar events, the daily brief, People notes,
Connections (Gmail, Slack, Telegram) and the file-based Production page with studios. Nothing on
disk is deleted: your workspace files, board folders and `Briefs/` stay where they are. The old
`permissions` table and the boards' card `votes` and `comments` tables are dropped from the database
by itself when the new version starts. What the AI knew about
people (`.kovar/people/*.md`) is copied once into memories ("About the user", "How the user wants
you to work", "About <name>"); the note files stay. Remove `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET` and the `kovar-connections` volume when you like. Jobs made from board cards
keep running as plain jobs.

Team messaging was removed earlier. Starting the new version drops its tables (channels, messages,
reactions, attachments) from the database by itself. The files sent in messages stay on disk until
you delete them once: the `uploads` folder next to the database.

```sh
rm -rf data/auth/uploads                                  # pnpm dev (or $KOVAR_DATA_DIR/uploads)
docker compose exec api rm -rf /kovar-data/uploads        # Docker
```

`GIPHY_API_KEY` is no longer read: remove it from your `.env`.

## Repo layout

| Path | What |
| --- | --- |
| `packages/web` | React UI: the studio (pieces, piece pages, Inbox, dashboard, calendar, sprints, Library, settings), jobs, memory, settings, chat dock |
| `packages/api` | Express: the studio, jobs, memory, settings and auth API under `/kovar/api`, live events, Library storage (S3 or disk), serves the web build and forwards the chat to opencode |
| `packages/jobs` | Job files, scheduler, the `kovar-jobs` and `kovar-studio` MCP servers, opencode memory plugin, opencode HTTP client, notifications (ntfy, webhook), shared settings |
| `packages/db` | SQLite: accounts, sessions, passkeys, and the studios (pieces, pages, events, posts, numbers, files, sprints, agent keys) |
| `ai-server/` | `opencode.json` (config seed), `configure.mjs` (merges MCP, skills, the memory plugin and the `job` agent into it), the skills, `run.sh` (keeps it running) and `dev.sh` (`pnpm dev:opencode`) |
| `docker/`, `Dockerfile`, `docker-compose.yml` | One image, three roles: `api`, `opencode`, `scheduler` |

`pnpm test` runs the vitest suites across db, jobs, api and web.
The previous app is preserved at git tag `legacy-v1`.
