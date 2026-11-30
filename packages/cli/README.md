# kovar-cli

Connect an AI agent (Claude Code, Codex, any MCP client) to your [kovar](https://github.com/Lawndlwd/kovar)
studio. The agent signs in **as you**: you approve it in kovar with your passkey, choose what it may
do, and revoke it whenever you like. No key to copy.

```sh
npx kovar-cli login https://kovar.example.com     # a page opens: check the code, approve
claude mcp add kovar -- npx -y kovar-cli mcp      # give Claude Code kovar's tools
```

Needs Node.js 20 or newer, and a kovar server you are a member of.

## Commands

| | |
|---|---|
| `kovar login [address] [--name "Claude Code · MacBook"] [--no-browser]` | Sign in. kovar shows a code; you check it in the page that opens and approve. |
| `kovar whoami` | Who the agent acts as, its studios and role in each, until when. |
| `kovar logout` | Sign out: the token stops working at once. |
| `kovar mcp` | Serve kovar's tools over stdio, for any MCP client. |

(`kovar` is `npx kovar-cli`, or the command itself after `npm install -g kovar-cli`.)

## What you allow

When approving, you choose where the agent works (one studio or all of yours), what it may do (*as an
agent*: read, write pages, comment, upload, move pieces up to a review, never approve, post or change
settings; *with my role*; or *read only*), for how long (1 to 90 days), and, for owners and admins,
kovar's AI memory and jobs. It never gets more than your own role. Every write it makes is listed
under its name in kovar's Settings › Security, where you revoke it.

## Tools

`kovar_whoami`, `studio_overview`, `studio_pieces`, `studio_piece`, `studio_create_piece`,
`studio_write_page`, `studio_comment`, `studio_move`, `studio_upload`, `studio_files`, `studio_inbox`,
`studio_mentions`, `studio_sprints`, `studio_numbers_due`, `studio_record_numbers`, and, when allowed,
`kovar_memory`, `kovar_remember`, `kovar_jobs`. kovar checks each call against what you allowed.

## Settings

| | |
|---|---|
| `KOVAR_URL` | kovar's address, when `login` isn't given one. |
| `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET` | A Cloudflare Access service token, when Access is in front of kovar (kept with the sign-in). |
| `KOVAR_CREDENTIALS` | Where the sign-in is kept (default `~/.config/kovar/credentials.json`, readable by you only). |
| `KOVAR_AGENT_KEY` | A studio key (with `KOVAR_URL`) instead of `login`: the older way. |

More: [docs/agents.md](https://github.com/Lawndlwd/kovar/blob/main/docs/agents.md).

## License

AGPL-3.0-only
