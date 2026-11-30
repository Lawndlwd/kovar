#!/bin/sh
# A second, throwaway copy of kovar for looking at screens without signing in: no sign-in
# (KOVAR_INSECURE_DEV, localhost only), its own database (data/auth/kovar-preview.db, never the real
# one), api on 3101 and the web app on 5174. Your normal `pnpm dev` keeps running beside it.
#
# The AI (chat, memory, jobs, voice) is on when .env has OPENCODE_PASSWORD (and GEMINI_API_KEY for the
# voice). The preview then runs its own AI server on 4196, with its own copy of your AI config
# (data/opencode/preview), pointed at this copy's internal port: its studio tools only ever reach the
# preview database. Workspace files (memory, jobs) are still data/workspaces, shared with `pnpm dev`.
# Only those keys are read from .env, so Library files stay on disk (no S3 bucket).
# Usage: pnpm dev:preview   (after `pnpm build`, for the AI's tools)
set -e
cd "$(dirname "$0")/../.."  # the repo root
export KOVAR_INSECURE_DEV=1 PORT=3101 KOVAR_INTERNAL_PORT=3102 KOVAR_DEV_DB="$PWD/data/auth/kovar-preview.db"
export KOVAR_API_PORT=3101 KOVAR_WEB_PORT=5174

if [ -f .env ]; then
  # The AI's keys only, nothing else from .env.
  eval "$(grep -E '^(OPENCODE_PASSWORD|KOVAR_INTERNAL_TOKEN|GEMINI_API_KEY)=' .env | sed 's/^/export /')"
fi
ai=""
if [ -n "${OPENCODE_PASSWORD:-}" ]; then
  export OPENCODE_URL=http://127.0.0.1:4196 KOVAR_API_INTERNAL_URL=http://127.0.0.1:3102
  export KOVAR_OPENCODE_DIR="$PWD/data/opencode/preview"
  export KOVAR_OPENCODE_CONFIG="$KOVAR_OPENCODE_DIR/opencode/opencode.json"
  mkdir -p "$(dirname "$KOVAR_OPENCODE_CONFIG")"
  # Your providers and models, fresh each start; what you change in the preview isn't kept.
  real="$PWD/data/opencode/config/opencode/opencode.json"
  [ -f "$real" ] && cp "$real" "$KOVAR_OPENCODE_CONFIG"
fi

# The api (and the AI server) run in their own process groups, so stopping the preview stops the
# watchers and their servers too (killing npx alone would leave them running, still holding the port).
set -m
(cd packages/api && exec npx tsx watch src/index.ts) &
api=$!
if [ -n "${OPENCODE_PASSWORD:-}" ]; then
  sh ai-server/dev.sh &
  ai=$!
fi
set +m
trap 'kill -TERM -- -"$api" 2>/dev/null; [ -n "$ai" ] && kill -TERM -- -"$ai" 2>/dev/null' EXIT INT TERM
cd packages/web && npx vite --port 5174 --strictPort
