# Contributing to kovar

Thanks for helping. Short version: **open an issue first, keep PRs small, `pnpm check` must pass.**

## Setup

Node 24+, pnpm 10.29+.

```bash
pnpm install && pnpm build
pnpm dev:preview    # the app on http://localhost:5174, no sign-in, its own throwaway database
```

With `OPENCODE_PASSWORD` in `.env` (and `GEMINI_API_KEY` for the voice), the preview also runs its own
AI server, so you can try the chat, memory, jobs and voice. Its studio tools reach only the preview
database; workspace files (memory, jobs) are the same folder `pnpm dev` uses.

`pnpm dev` runs the real thing (sign-in with a passkey, port 5173). `pnpm dev:opencode` adds the AI server.

## Before you open a PR

```bash
pnpm check    # format · lint · typecheck · test · dead code
pnpm build
```

Both must pass with **zero output from lint**. CI runs the same.

## The rules

The full list is in [AGENTS.md](AGENTS.md) (it's for humans too). The ones people trip on:

- **Fix, don't silence.** No `oxlint-disable`, `@ts-expect-error`, `any`, `as unknown as` or `!` to make a check pass.
- **`type`, not `interface`.** Validate anything from outside (bodies, files, JSON) with zod.
- **Use the components.** No raw `<input>`, `<button>`, `<select>`. Use `packages/web/src/components/`.
- **UI text goes in `locales/en.json`** via `t('…')`. A test fails on hard-coded strings.
- **Settings live in `settings.ts`** and `.env.example`. Never read `process.env` anywhere else.
- **One component or hook per file.** Helpers in `src/helpers/`, types in `src/types/`.
- **New logic gets a test** next to it (`*.test.ts`).

Architecture: [.opencode/knowledges/architecture.md](.opencode/knowledges/architecture.md).

## Pull requests

- One change per PR. Say what it does and why; add a screenshot for UI changes.
- Commit messages: [Conventional Commits](https://www.conventionalcommits.org) (`feat(web): …`, `fix(api): …`).
- If it changes user-visible behavior, say so.

## Translations

Languages are in `packages/web/src/locales/*.json`. Add missing keys or a new language; `en.json` is the source.
See [.opencode/knowledges/i18n.md](.opencode/knowledges/i18n.md).

## License

By contributing, you agree your work is released under the [AGPL-3.0](LICENSE).
