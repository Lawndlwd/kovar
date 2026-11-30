# Upgrading kovar

Notes for moving an existing deployment to a newer version. Back to the [README](../README.md).

**One environment.** `ai.env` is gone: AI provider keys go in the same `.env` (Dokploy →
Environment) as every other setting. Move its lines there, then delete it. The AI container reads
that file, minus kovar's own settings (`KOVAR_*`, `CF_*`, `CLOUDFLARE_*`, `GEMINI_API_KEY`).


**Optional parts and settings.** The AI and the Cloudflare tunnel are now optional Compose profiles.
An existing deployment keeps its setup by adding `COMPOSE_PROFILES=ai,tunnel` to its environment.
AI provider keys (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, any custom one…) are no longer passed by
name: put them in `.env` (see "One environment" above). `NTFY_URL` has no default any more: set it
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

