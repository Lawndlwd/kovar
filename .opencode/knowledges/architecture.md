# Kovar architecture (for coding agents)

Kovar is a production studio: a team (and its agents) makes pieces (videos, images, carousels,
audio, text) for social accounts, from idea to posted, with reviews, files, a calendar, sprints and
numbers. kovar never posts anything to a social account. pnpm + turbo monorepo, Node 24,
TypeScript 7, ESM everywhere.

## Packages

- `packages/db` — SQLite (`node:sqlite`), migrations by `PRAGMA user_version` (`migrations.ts`:
  append a step, never edit one). Auth (`users`, `credentials`, `sessions`, `recovery_codes`) and the
  studios: `studios.ts` (channels, series, stages, members), `pieces.ts` (pieces and how they move
  through the pipeline: approve, send back, running numbers), `piece-pages.ts` (markdown pages,
  versioned saves), `piece-events.ts` (activity, comments), `posts.ts` (posts and their numbers),
  `notifications.ts` (Inbox), `files.ts` (Library rows), `sprints.ts`, `agent-keys.ts`,
  `agent-connections.ts` (agents members sign in: codes, hashed tokens, audit). Domain types
  in `studio-types.ts`. Every store is a class over a `DatabaseSync`, with tests next to it.
- `packages/jobs` — the AI's side, no HTTP: workspaces (`workspaces.ts`, `safeResolve`), scheduled
  jobs (`job-file.ts`, `runs.ts`, `scheduler.ts`), the AI's memory (`memory/`, files under
  `.kovar/memory`), the opencode client and plugin (`opencode.ts`, `opencode-plugin/server.ts`),
  and the MCP servers: `mcp.ts` (jobs, team, studio tools for opencode's AI) and `studio-mcp.ts`
  (studio tools alone, for Claude Code with a key). Tools in `mcp/tools/*` (the studio tools come
  from `kovar-cli`); they reach kovar through `connections/client.ts` (the api's internal port) or
  `studio/transport.ts` (internal port, or the public address with a studio key). Errors carry an
  HTTP status (`errors.ts`).
- `packages/cli` — `kovar-cli`, published on its own (depends on nothing of kovar's): the `kovar`
  command for agents outside kovar. `kovar login` (the device flow: `device-login.ts`, the sign-in kept
  in `credentials.ts`), `whoami`, `logout`, and `kovar mcp`, which serves the studio tools
  (`tools/studio.ts`, also used by `@kovar/jobs`) and the account tools over the public address
  (`remote.ts`). See docs/agents.md.
- `packages/api` — Express 5. `studio/` is the product: `routes.ts` (studio, settings, pieces,
  pages, review, comments, posts, Inbox) plus `files-routes.ts` (Library), `sprints-routes.ts`,
  `team-routes.ts` (members, agent keys), `agent-routes.ts` (mentions, numbers due, stats);
  `context.ts` resolves the caller and their role (`access.ts`: the role matrix, `agent` included),
  `file-storage.ts` keeps Library files in S3 (signed links, the browser talks to the bucket) or on
  disk without one. Bodies validated with zod (`body.ts`); one error handler. `auth/`: the gate
  every request passes (Host, Cloudflare Access, same-origin, passkey session; agent keys reach only
  `/ws/:ws/studio`), passkeys, recovery codes, sessions. `internal.ts`: the AI's port (studios as the
  agent "ai"). `events.ts`: live updates over SSE (file changes, and `.kovar/studio` after a studio
  write). `spa.ts` serves the web build and forwards `/api/*` to opencode (the chat talks to it).
- `packages/web` — React 19 + React Compiler, TanStack Query, react-router 7, Vite. `api.ts` is the
  only HTTP client. One component per file. `src/studio/` holds the studio's views (setup, pieces
  board/table, piece page, Inbox, dashboard, calendar, sprints, Library, settings); also `jobs/`,
  `memory/`, `opencode/`, `settings/`, `home/`. Shared controls in `src/components/` (the page editor
  is `components/markdown/MarkdownEditor.tsx`: @mentions, file drops), hooks in `src/hooks/`, pure
  code in `src/helpers/` (`studio`, `studioPlan`, `studioStats`, `upload`, `dates`…), types in
  `src/types/`, the shell in `src/shell/`. See `dev-code-structure`.

## Data flow

```
web (TanStack Query) ──► api /ws/:ws/studio ──► @kovar/db (SQLite) ◄── api internal port ◄── AI (MCP)
        ▲                       │                                  ◄── agent key ◄── Claude Code
        └── SSE (.kovar/studio) ┘          Library bytes: browser ⇄ S3 (signed links)
```

- Studio data lives in the database, never in files. Every write checks the caller's role and
  channels, records an event, and announces `.kovar/studio` so open pages refresh.
- Page saves send the version they started from; a newer one answers 409 with the page as it is.
- Workspaces are folders under `WORKSPACES_ROOT`, the AI's working directory; a workspace becomes a
  studio when someone sets one up. Paths from requests go through `safeResolve`.
- The voice (`api/src/voice/`, `web/src/voice/`): the browser streams its mic over
  `/kovar/api/ws/:ws/voice` (behind the same guard); the api holds the Gemini Live socket and its key.
  Mechanics follow EricTechPro/jarvis (resumption on goAway, non-blocking slow tools, news held until
  the call is quiet). Quick tools read the studio as the caller; `send_agent` starts a kovar AI
  (opencode) session that ends with an OUTCOME/REPORT, watched like jobs are; `web_search` runs one
  short session with the lean `search` agent (web tools only, `KOVAR_SEARCH_MODEL`) and answers in the call.
- Mail (`api/src/mail/`, Settings › Mail): SMTP settings and email templates live in the database;
  the SMTP password is sealed (AES-GCM) with `secret.key` next to `kovar.db` and never sent back.
  Invites are stored (hashed codes, 7 days), emailed when they carry an address, and put a member
  straight into the studio (workspace) and role they were invited to.
- Email to contacts (`api/src/studio/outreach-routes.ts`, `api/src/mail/outbox.ts`, Settings › Contacts and
  Emails): a studio's contacts, templates and send history live in the database; owners and producers
  only, never agents. Sending writes one email per contact and goes out one at a time in the
  background, at most `KOVAR_MAIL_DAILY_LIMIT` a day per studio. Each email carries the contact's
  own unsubscribe link (`/kovar/api/unsubscribe/<token>`, public, plus `List-Unsubscribe` one-click);
  unsubscribed contacts are skipped. "Write with AI" drafts a template with the tool-less `writer`
  agent; the person edits and saves it, the AI never sends.

## Where things live

- Routes: `/w/:ws/studio/...`, `/w/:ws/{memory,jobs,opencode,settings}` (`web/src/routes.tsx`). Settings
  is one page, `/w/:ws/settings/<section>`, its menu grouped and filtered by role (`helpers/settingsSections.ts`).
- Job files: `<ws>/.opencode/jobs/<name>.md` + `<name>.runs.jsonl`.
- Product AI config: `ai-server/` (seeded into the server's config dir; not this `.opencode/`):
  skills `studio`, `studio-numbers` (vidIQ, read-only), `schedule-job`.

## Settings and optional parts

Every setting comes from the environment through `packages/jobs/src/settings.ts` (shared by the api,
the scheduler, the MCP servers), `packages/api/src/settings.ts` (the api's own) and
`packages/cli/src/settings.ts` (the `kovar` command's), each typed with zod
and defaulted; `.env.example` lists them all. The AI is on when `OPENCODE_PASSWORD` is set: without it
the api registers no AI routes (chat, memory, jobs, opencode), opens no internal port and no voice, and
`GET /kovar/api/config.js` tells the browser (`window.__KOVAR__`, read by `web/src/helpers/features.ts`)
so the AI's views, menus and shortcuts never render. Docker Compose makes the AI (`ai`) and the
Cloudflare tunnel (`tunnel`) optional profiles; every setting, provider keys included, lives in the one `.env` (Dokploy → Environment); the
opencode container reads it minus kovar's own settings (`docker/entrypoint.sh`).

## The chat

`web/src/chat/` is kovar's own chat: assistant-ui draws it (`useExternalStoreRuntime`), fed by our bridge
`hooks/useChatSession.ts`, which reads a session through `@opencode/client` (pinned to the server's
version, 2.2.5) and follows opencode's event stream (`/api/event`), writing streamed text in as it comes
(`helpers/chatThread.ts`) and re-reading the messages after other events. Permission questions and forms
are kovar components. The browser reaches opencode only at `/api/*`, through the api, which adds its
password; opencode's own web UI is never served.

Each conversation is its creator's: `ChatSessionStore` (@kovar/db) records the owner when kovar opens a
session (`chat-routes`, and the voice's agents and lookups), and `opencode-gate` stands in front of
`/api/*`. A session someone else owns answers 404; one with no owner (a scheduled job's run) is the
workspace's. Listing sessions goes through kovar (`/ws/:ws/chat/sessions`, the asker's own), the live
`/api/event` stream is filtered per person (`helpers/chat-access.ts`), and everything else on opencode's
API is refused.

