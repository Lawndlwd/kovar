<div align="center">

# Kovar

**The production studio for teams that make social content.**
Idea → script → cut → review → posted. One board, your pipeline, an AI beside you if you want one.

[![CI](https://github.com/Lawndlwd/kovar/actions/workflows/ci.yml/badge.svg)](https://github.com/Lawndlwd/kovar/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
![Self-hosted](https://img.shields.io/badge/self--hosted-docker-2496ED)
![Node 24+](https://img.shields.io/badge/node-24%2B-339933)

<a href="docs/demo.mp4"><img src="docs/demo.gif" alt="Kovar demo: board, briefs, inbox, dashboard, AI chat writing a brief, memory, jobs, voice call, emails, Arabic RTL" width="100%"></a>

<sub>▶ <a href="docs/demo.mp4">Full video with sound (2:30)</a>: the AI writes a brief, and you talk to kovar out loud.</sub>

</div>

---

## What it does

### 🎬 Make

| | |
|---|---|
| **Pieces** | Every video, image, carousel or post on a board by stage. Drag to move, or switch to a table. |
| **Pages** | Each piece has a Notion-style brief. `@` people and agents, drop or paste files. |
| **Reviews** | Review stages wait for a person: approve, or send back with a note. |
| **Inbox** | Only what needs *you*: approvals, new cuts, posts to make, mentions. |
| **Library** | The studio's drive. Uploads go straight to any S3 bucket, or the server's disk. |
| **Search** | `⌘K` finds pieces, pages, files and commands. `⌥↵` opens it in a split view beside. |

### 📅 Plan & track

| | |
|---|---|
| **Channels** | One audience, one language (RTL works), many platforms, a daily goal, a running `CASE #{n}`. |
| **Series** | A kind of piece you make again and again, with the pages a new one starts with. |
| **Calendar** | Drag ready pieces into free posting slots. |
| **Sprints** | A goal over a few weeks ("10K followers"), with the pieces made for it. |
| **Dashboard** | Posts vs. daily goal, views at 24 h / 3 d / 7 d, best pieces, by series. |

### 👥 Team & outreach

| | |
|---|---|
| **People** | Passkey sign-in, invite links by email, roles (owner, producer, reviewer, viewer), per channel. |
| **Contacts** | Guests, sponsors, clients. Add one by one or paste a list / CSV. Tags. |
| **Emails** | Write a template once (`{first_name}`…), send to a tag. Unsubscribe link, daily limit, history. Your own SMTP. |
| **Notifications** | In the app, plus ntfy or a webhook for sign-ins, jobs and alerts. |

### 🤖 AI *(optional)*

| | |
|---|---|
| **Chat** | `⌘J` beside any page. Sees the studio, writes briefs, answers "what's stuck?". Pick the model per chat. |
| **Voice** | Talk to kovar. It answers out loud, opens pieces for you, and sends agents to research or fill briefs. |
| **Memory** | What the AI knows about you and your brands, as small markdown pages. |
| **Jobs** | "Every morning at 9, update the numbers". Scheduled runs, logs, push when done. |
| **Agents** | `@ai` in pages and comments. Connect Claude Code (or any MCP agent) with `kovar login`: you approve it, it works as you. Agents write, never approve or post. |
| **Email drafts** | "Write with AI" in an email template. It drafts, you send. |

Powered by [opencode](https://opencode.ai), with any model. Voice uses Gemini Live.

### 📱 Everywhere

Works on your phone (install it to the home screen), in **English, French, Arabic and Turkish**, light or dark.

<img src="docs/mobile.png" alt="Kovar on a phone: Today, Pieces, Calendar, Dashboard" width="100%">

> Kovar **never posts** to your social accounts. You post, then paste the link. Kovar tracks the numbers.

## Quick start

**Docker** (recommended):

```bash
cp .env.example .env    # set APP_URL and WORKSPACES_HOST_DIR, that's all that's required
docker compose up -d --build
```

The api listens on `127.0.0.1:3001`: point your HTTPS proxy (or a [Cloudflare tunnel](docs/self-hosting.md#deploy)) at it.
Open `APP_URL/login`, enter the **setup code** printed in the api log, create your passkey. Done.

Want the AI too? Set `COMPOSE_PROFILES=ai` and add your provider keys to the same `.env`.

**Local**:

```bash
pnpm install && pnpm build
pnpm dev            # http://localhost:5173
pnpm dev:opencode   # optional: the AI server (chat, memory, jobs, voice)
pnpm dev:preview    # no sign-in, throwaway database, :5174 (+ its own AI if .env has the keys)
```

## Connect an agent

Claude Code, Codex or any MCP client works in your studios **as you**, with what you allow:

```bash
npx kovar-cli login https://kovar.example.com   # a page opens: check the code, choose what it may do, approve
claude mcp add kovar -- npx -y kovar-cli mcp    # the studio tools: pieces, pages, comments, files, Inbox…
```

No key to copy: you approve it with your passkey, its token expires, and you revoke it in
**Settings → Security**, where everything it wrote is listed. See [Agents](docs/agents.md).

## How it works

1. **Set up a studio** — name it, add channels (audience + language + platforms), add series (a kind of piece and its starting pages).
2. **Make pieces** — write the brief, drop the cut, move it along your pipeline.
3. **Review** — reviewers approve or send back from their Inbox.
4. **Post** — post it yourself, paste the links. It moves to *Live*.
5. **Learn** — views and likes at 24 h / 3 d / 7 d, typed or read by an agent.

## Docs

- 🚀 [Self-hosting](docs/self-hosting.md) — deploy, Cloudflare tunnel, security, S3, agents, jobs, troubleshooting
- 🤖 [Agents](docs/agents.md) — `kovar login`, the MCP tools, permissions, revoking, Cloudflare Access
- ⬆️ [Upgrading](docs/upgrading.md)
- 🧱 [Architecture](.opencode/knowledges/architecture.md)
- 🤝 [Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md)

## Stack

React + Vite · Express · SQLite · TypeScript · pnpm + Turborepo · opencode (optional AI)

| Path | What |
|---|---|
| `packages/web` | The React app |
| `packages/api` | REST API, auth, live events, file storage |
| `packages/jobs` | Scheduler, MCP servers, notifications |
| `packages/cli` | `kovar-cli`: the `kovar` command for agents (login, MCP tools) |
| `packages/db` | SQLite schema and queries |
| `ai-server/` | opencode config seed and skills |

## License

[AGPL-3.0](LICENSE). Use it, self-host it, change it. If you run a modified kovar for others, share your changes.
