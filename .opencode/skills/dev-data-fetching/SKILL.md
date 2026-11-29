---
name: dev-data-fetching
description: How the web app talks to the API — the api.ts client, ApiError, TanStack Query keys and defaults, SSE invalidation instead of polling, cancellation, optimistic updates. Use when adding queries, mutations, API calls, or polling.
---

# Data fetching

Server state lives in TanStack Query. The files on disk are the source of truth and change under us
(the AI, the scheduler, other tabs); the app stays fresh through **live file events**, not polling.

## When to use

- Adding an endpoint call, a `useQuery`/`useQueries`, a mutation, an optimistic update, or a
  `refetchInterval`.

## Rules

### One client: `api.ts`

✅ Every request goes through `api.*` in `packages/web/src/api.ts`, built on `req<T>()` with a
precise return type. New endpoint → new typed method; paths are encoded (`enc()` for workspace
paths, `encodeURIComponent` for query values).
✅ Failures throw `ApiError` (`status`, server `message`, parsed `body` — e.g. a 409 with the current
`mtime`). Branch on `err instanceof ApiError && err.status === 409`, not on message text.
❌ `fetch` in a component; `req()` without a type argument; string-concatenated unencoded input.

### Query defaults (`main.tsx`)

- `staleTime: 30_000` — cached data is reused for 30 s; live events invalidate what changed.
- `retry`: one retry for network errors and 5xx; none for 4xx.
- `refetchOnWindowFocus: false`.
Override per query only with a reason (e.g. `staleTime: Infinity` for config you load once).

### Keys

✅ `[area, ws, …specifics]`: `['studio', ws, 'pieces']`, `['studio', ws, 'piece', id]`,
`['studio', ws, 'library']`, `['jobs', ws]`, `['runs', ws, job]`. Everything of a studio starts with
`['studio', ws]`, so one invalidation (after a write, or the live event) refreshes it all. Same data →
same key everywhere. Global (not per workspace): `['config']`, `['memory', 'global']`.
❌ Two spellings of the same resource; volatile values in keys that aren't request inputs.

### Live refresh over polling

`useWorkspaceEvents` (`hooks/`) subscribes to `/events` (SSE; chokidar on the workspace) and invalidates
by path: `.kovar/studio` (announced by the api after every studio write) → `['studio', ws]`,
`jobs`/`runs` for `.opencode/jobs/`, `memory` for `.kovar/memory/`.

✅ A new studio write → `announce(ws.path, '.kovar/studio')` in its route (`c.changed()`), no polling.
✅ Poll only what has no live event: global memory (outside the workspace), server health, the
chat session tracker. Pause polling when hidden (`useInterval(fn, null)`).
❌ `refetchInterval` on studio data or anything inside the workspace.

### Cancellation

✅ Pass TanStack's `signal` through for requests that can be superseded (search as you type, paging a
range): `queryFn: ({ signal }) => api.something(ws, q, signal)`.

### Writes

✅ After a mutation, `await qc.invalidateQueries({ queryKey: [...] })` for what it changed (SSE will
also arrive; invalidating keeps the UI snappy).
✅ Writes go through `useStudioWrite` (busy state, invalidation, the error as a toast).
✅ Saves that must not clobber another writer send the version they started from and handle 409
(a studio page: `PageEditor`; a memory or config file: the base `mtime`).
✅ Debounced editor saves use `useDebouncedSave` (see `dev-react-effects`).

## Common mistakes

- `enabled` missing on a query whose inputs may be empty (`enabled: !!ws`).
- Reading `data` without handling `error` and loading (show the skeleton/`lede danger-t` like other views).
- Forgetting that `useQueries` returns a new array each render — derive from it in render, don't
  store it in state.

## Verify

```sh
pnpm --filter @kovar/web test && pnpm lint
```
Test pure helpers (key builders, optimistic reducers) directly; `api.test.ts` shows how to stub `fetch`.
